# Passa-fio oblongo para furo de painel (conceito Baseforma).
# Orientacao de impressao: face visivel da aba na mesa (z = 0), colar para cima.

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
larguraFuro = _num("larguraFuro", 16.0, 8.0, 30.0)
comprimentoFuro = _num("comprimentoFuro", 50.0, 30.0, 150.0)
espessuraChapa = _num("espessuraChapa", 3.0, 0.5, 25.0)
parede = _num("parede", 1.6, 1.2, 3.0)
abaLargura = _num("abaLargura", 3.0, 1.5, 8.0)

F = larguraFuro / 2.0
L = max(0.0, comprimentoFuro - larguraFuro)             # trecho reto entre centros
aba = 1.6
rin = F - parede
rc = F - 0.1
rf = F + abaLargura
zp = aba + espessuraChapa
garra = max(0.6, min(1.2, 0.03 * larguraFuro + 0.4))
rampa = F + garra - rc  # 45-degree overhang into the retaining lip
ztop = zp + rampa + 0.4 + max(1.5, 2.5 * garra)

PERFIL = [
    (rin, 0.0), (rf, 0.0), (rf, aba), (rc, aba), (rc, zp),
    (F + garra, zp + rampa), (F + garra, zp + rampa + 0.4), (rc - 0.3, ztop), (rin, ztop),
]
RAIOS = [min(0.8, 0.4 * parede), 0.6, 0.5, 0.3, 0, 0, 0.2, 0.3, 0.3]
secao = _curve(PERFIL, RAIOS, True, _xz)


def _placed(angle, dx):
    c = secao.DuplicateCurve()
    c.Transform(rg.Transform.Rotation(angle, rg.Vector3d.ZAxis, rg.Point3d.Origin))
    c.Transform(rg.Transform.Translation(dx, 0.0, 0.0))
    return c


if L < 0.05:
    a = _revolve(secao)
else:
    # A mesma secao percorre o contorno oblongo: duas meias voltas e dois trechos retos.
    h = L / 2.0
    pecas = [
        _revolve(_placed(-math.pi / 2.0, h), h, 0.0, 0.0, math.pi),
        _extrude(_placed(math.pi / 2.0, h), rg.Vector3d(-L, 0.0, 0.0), False),
        _revolve(_placed(math.pi / 2.0, -h), -h, 0.0, 0.0, math.pi),
        _extrude(_placed(-math.pi / 2.0, -h), rg.Vector3d(L, 0.0, 0.0), False),
    ]
    unidas = rg.Brep.JoinBreps(pecas, TOL)
    if not unidas or len(unidas) != 1 or not unidas[0].IsSolid:
        raise ValueError("O contorno oblongo nao fechou.")
    a = _clean(unidas[0])

if larguraFuro < 25.0:
    # Rasgos nas duas pontas arredondadas, onde o colar e mais rigido.
    s = L / 2.0 + F + garra + 1.0
    rasgo = rg.Box(rg.Plane.WorldXY, rg.Interval(-s, s), rg.Interval(-0.6, 0.6),
                   rg.Interval(aba + 0.8, ztop + 1.0)).ToBrep()
    a = _difference(a, rasgo, "rasgos do colar")
a = _finish(a)
