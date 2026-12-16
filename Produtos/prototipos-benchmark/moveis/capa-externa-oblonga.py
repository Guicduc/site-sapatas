import Rhino.Geometry as rg


def prism(outline, height):
    wall = rg.Surface.CreateExtrusion(outline, rg.Vector3d(0, 0, height)).ToBrep()
    wall.Faces.SplitKinkyFaces()
    solid = wall.CapPlanarHoles(0.01)
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    return solid

def profile(offset, z):
    r = largura / 2.0 + offset
    x = trechoReto / 2.0
    a0 = rg.Point3d(-x, -r, z)
    a1 = rg.Point3d(x, -r, z)
    a2 = rg.Point3d(x, r, z)
    a3 = rg.Point3d(-x, r, z)
    curve = rg.PolyCurve()
    curve.Append(rg.Line(a0, a1))
    curve.Append(rg.Arc(a1, rg.Point3d(x + r, 0, z), a2))
    curve.Append(rg.Line(a2, a3))
    curve.Append(rg.Arc(a3, rg.Point3d(-x - r, 0, z), a0))
    return curve


# The cutter crosses the rim but leaves a 3 mm sole.
wall = 2.4
sole = 3.0
outside = prism(profile(folga + wall, 0), profundidade + sole)
inside = prism(profile(folga, sole), profundidade + 1.0)
shells = rg.Brep.CreateBooleanDifference(outside, inside, 0.01)
if not shells or len(shells) != 1 or not shells[0].IsSolid:
    raise ValueError("Nao foi possivel fechar o copo.")
a = shells[0]
