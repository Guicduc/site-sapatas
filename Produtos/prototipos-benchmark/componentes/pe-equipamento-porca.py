# Pe de equipamento com alojamento para porca sextavada (conceito Baseforma).
# Orientacao de impressao: face que encosta no equipamento na mesa (z = 0); a face de piso
# fica em cima, com a boca sextavada por onde a porca entra. O parafuso vem do equipamento,
# atravessa o teto de TPU e aperta a porca contra ele.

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


def _revolve(curve, cx=0.0, cy=0.0, a0=None, a1=None):
    axis = rg.Line(rg.Point3d(cx, cy, 0.0), rg.Point3d(cx, cy, 1.0))
    if a0 is None:
        surface = rg.RevSurface.Create(curve, axis)
    else:
        surface = rg.RevSurface.Create(curve, axis, a0, a1)
    return _clean(rg.Brep.CreateFromRevSurface(surface, False, False))


def _extrude(curve, vector, cap=True):
    brep = _clean(rg.Surface.CreateExtrusion(curve, vector).ToBrep())
    if cap:
        brep = _clean(brep.CapPlanarHoles(TOL))
    return brep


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
rosca = _num("rosca", 6.0, 4.0, 8.0)
diametro = _num("diametro", 30.0, 22.0, 60.0)
altura = _num("altura", 18.0, 14.0, 40.0)

# ISO 4032: medida entre faces (s), altura da porca (m) e furo de passagem medio (ISO 273).
PORCAS = {4: (7.0, 3.2, 4.5), 6: (10.0, 5.2, 6.6), 8: (13.0, 6.8, 9.0)}
rosca = min(PORCAS.keys(), key=lambda k: abs(k - rosca))
s, m, passagem = PORCAS[rosca]

R = diametro / 2.0
H = altura
sextavado = s + 0.1                                     # aperto leve: a porca fica presa no TPU
canto = sextavado / math.sqrt(3.0)
teto = max(3.0, min(8.0, 0.25 * H))                     # camada de TPU presa entre porca e equipamento
Rt = max(R - H * math.tan(math.radians(6.0)), canto + 2.0)

PERFIL = [(0.0, 0.0), (Rt, 0.0), (R, H), (0.0, H)]
RAIOS = [0, 0.8, 1.5, 0]
a = _revolve(_curve(PERFIL, RAIOS, False, _xz))

hexagono = rg.Polyline([
    rg.Point3d(canto * math.cos(math.radians(60 * i)), canto * math.sin(math.radians(60 * i)), teto)
    for i in range(7)
]).ToNurbsCurve()
a = _difference(a, _extrude(hexagono, rg.Vector3d(0.0, 0.0, H + 1.0 - teto)), "alojamento da porca")

furo = rg.Cylinder(rg.Circle(rg.Plane(rg.Point3d(0.0, 0.0, -1.0), rg.Vector3d.ZAxis), passagem / 2.0),
                   teto + 1.5).ToBrep(True, True)
a = _finish(_difference(a, furo, "furo do parafuso"))
