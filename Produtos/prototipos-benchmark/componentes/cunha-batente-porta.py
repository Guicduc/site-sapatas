# Cunha batente de porta com furo de puxar (conceito Baseforma).
# Orientacao de impressao: face de apoio no piso na mesa (z = 0). O furo transversal
# tem perfil em gota para imprimir sem suporte.

import math
import Rhino.Geometry as rg

TOL = 0.01


def _num(name, default, lo, hi):
    """Read a GhPython input; fall back to the default when run standalone."""
    value = globals().get(name, None)
    try:
        value = float(value)
    except (TypeError, ValueError):
        value = float(default)
    if value != value:
        value = float(default)
    return max(lo, min(hi, value))


def _fillets(pts, radii, closed):
    """Tangent points and arc midpoint for each rounded profile corner."""
    n = len(pts)
    data = [None] * n
    for i in range(n):
        r = radii[i] if i < len(radii) else 0.0
        if r <= 0.0 or (not closed and (i == 0 or i == n - 1)):
            continue
        p, a, b = pts[i], pts[i - 1], pts[(i + 1) % n]
        va = (a[0] - p[0], a[1] - p[1])
        vb = (b[0] - p[0], b[1] - p[1])
        la = math.hypot(va[0], va[1])
        lb = math.hypot(vb[0], vb[1])
        if la < 1e-6 or lb < 1e-6:
            continue
        u1 = (va[0] / la, va[1] / la)
        u2 = (vb[0] / lb, vb[1] / lb)
        ang = math.acos(max(-1.0, min(1.0, u1[0] * u2[0] + u1[1] * u2[1])))
        if ang < 1e-3 or ang > math.pi - 1e-3:
            continue
        half = ang / 2.0
        d = r / math.tan(half)
        dmax = 0.45 * min(la, lb)
        if d > dmax:
            d = dmax
            r = d * math.tan(half)
        if r < 0.02:
            continue
        bx, by = u1[0] + u2[0], u1[1] + u2[1]
        bl = math.hypot(bx, by)
        bx, by = bx / bl, by / bl
        k = r / math.sin(half)
        cen = (p[0] + bx * k, p[1] + by * k)
        data[i] = ((p[0] + u1[0] * d, p[1] + u1[1] * d),
                   (cen[0] - bx * r, cen[1] - by * r),
                   (p[0] + u2[0] * d, p[1] + u2[1] * d))
    return data


def _xz(p):
    return rg.Point3d(p[0], 0.0, p[1])


def _curve(pts, radii, closed, to3d):
    """Polyline profile with tangent arcs at the requested corners."""
    data = _fillets(pts, radii, closed)
    n = len(pts)
    curve = rg.PolyCurve()
    order = list(range(1, n)) + ([0] if closed else [])
    prev = 0
    for i in order:
        a = data[prev][2] if data[prev] else pts[prev]
        b = data[i][0] if data[i] else pts[i]
        if math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6:
            curve.Append(rg.Line(to3d(a), to3d(b)))
        if data[i]:
            curve.Append(rg.Arc(to3d(data[i][0]), to3d(data[i][1]), to3d(data[i][2])))
        prev = i
    return curve


def _clean(brep):
    if brep is None:
        raise ValueError("Geometria nao gerada.")
    brep.Faces.SplitKinkyFaces()
    return brep


def _extrude(curve, vector, cap=True):
    brep = _clean(rg.Surface.CreateExtrusion(curve, vector).ToBrep())
    if cap:
        brep = _clean(brep.CapPlanarHoles(TOL))
    return brep


def _moved(curve, dx, dy, dz):
    c = curve.DuplicateCurve()
    c.Transform(rg.Transform.Translation(dx, dy, dz))
    return c


def _difference(body, cutter, what):
    # Rhino uses orientation to decide which side of each surface to keep.
    # An inward extrusion can otherwise produce the cutter as a valid solid.
    for solid in (body, cutter):
        if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
            solid.Flip()
        if solid.SolidOrientation != rg.BrepSolidOrientation.Outward:
            raise ValueError("Solid orientation unavailable: " + what)
    result = rg.Brep.CreateBooleanDifference(body, cutter, TOL)
    if not result or len(result) != 1 or not result[0].IsSolid:
        raise ValueError("Falha na subtracao: " + what)
    return result[0]


def _finish(brep):
    if not brep.IsValid or not brep.IsSolid:
        raise ValueError("A peca nao fechou como solido valido.")
    if brep.SolidOrientation == rg.BrepSolidOrientation.Inward:
        brep.Flip()
    box = brep.GetBoundingBox(True)
    brep.Transform(rg.Transform.Translation(0.0, 0.0, -box.Min.Z))
    return brep


# --- Parametros e geometria ---
comprimento = _num("comprimento", 110.0, 60.0, 160.0)
largura = _num("largura", 35.0, 20.0, 60.0)
alturaMaxima = _num("alturaMaxima", 24.0, 12.0, 40.0)
alturaPonta = _num("alturaPonta", 2.0, 1.0, 6.0)

L = comprimento
H = alturaMaxima
r = min(8.0, (H - 5.0) / (1.0 + math.sqrt(2.0)))        # raio do furo de puxar
furo = r >= 5.0
plato = max(0.3 * L, 2.0 * r + 8.0) if furo else 0.3 * L

PERFIL = [(0.0, 0.0), (L, 0.0), (L, H), (L - plato, H), (0.0, alturaPonta)]
RAIOS = [0.4, 1.0, min(5.0, 0.25 * H), 20.0, 0.9 * alturaPonta]
perfil = _moved(_curve(PERFIL, RAIOS, True, _xz), 0.0, -largura / 2.0, 0.0)
a = _extrude(perfil, rg.Vector3d(0.0, largura, 0.0))

if furo:
    xc, zc = L - plato / 2.0, 2.5 + r
    k = r / math.sqrt(2.0)
    gota = rg.PolyCurve()
    gota.Append(rg.Arc(rg.Point3d(xc + k, 0.0, zc + k), rg.Point3d(xc, 0.0, zc - r),
                       rg.Point3d(xc - k, 0.0, zc + k)))
    gota.Append(rg.Line(rg.Point3d(xc - k, 0.0, zc + k), rg.Point3d(xc, 0.0, zc + r * math.sqrt(2.0))))
    gota.Append(rg.Line(rg.Point3d(xc, 0.0, zc + r * math.sqrt(2.0)), rg.Point3d(xc + k, 0.0, zc + k)))
    gota = _moved(gota, 0.0, -largura / 2.0 - 1.0, 0.0)
    a = _difference(a, _extrude(gota, rg.Vector3d(0.0, largura + 2.0, 0.0)), "furo de puxar")
a = _finish(a)
