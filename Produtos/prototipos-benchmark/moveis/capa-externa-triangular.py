import math
import Rhino.Geometry as rg


def prism(outline, height):
    wall = rg.Surface.CreateExtrusion(outline, rg.Vector3d(0, 0, height)).ToBrep()
    wall.Faces.SplitKinkyFaces()
    solid = wall.CapPlanarHoles(0.01)
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    return solid

def polygon(points, z):
    pts = [rg.Point3d(x, y, z) for x, y in points]
    return rg.PolylineCurve(pts + [pts[0]])

def profile(offset, z):
    # Equilateral section. Offsetting each face adds twice that offset to
    # the circumradius and preserves the nominal wall at all three faces.
    radius = lado / math.sqrt(3.0) + 2.0 * offset
    points = []
    for angle in (90, 210, 330):
        theta = math.radians(angle)
        points.append((radius * math.cos(theta), radius * math.sin(theta)))
    return polygon(points, z)


# The cutter crosses the rim but leaves a 3 mm sole.
wall = 2.4
sole = 3.0
outside = prism(profile(folga + wall, 0), profundidade + sole)
inside = prism(profile(folga, sole), profundidade + 1.0)
shells = rg.Brep.CreateBooleanDifference(outside, inside, 0.01)
if not shells or len(shells) != 1 or not shells[0].IsSolid:
    raise ValueError("Nao foi possivel fechar o copo.")
a = shells[0]
