import Rhino.Geometry as rg


def revolve(section):
    curve = rg.PolylineCurve([rg.Point3d(r, 0, z) for r, z in section])
    axis = rg.Line(rg.Point3d.Origin, rg.Point3d(0, 0, 1))
    surface = rg.RevSurface.Create(curve, axis)
    # The section is closed around the central screw hole.
    solid = rg.Brep.CreateFromRevSurface(surface, False, False)
    solid.Faces.SplitKinkyFaces()
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    return solid

# The flat underside mounts to the furniture. Above the screw head, the
# replaceable adhesive felt disc sits in a shallow pocket and protrudes in use.
r = diametroFeltro / 2.0 + 0.2
outer = r + 2.0
hole = diametroParafuso / 2.0 + 0.2
head = diametroParafuso + 0.3
bed = head - hole + 1.8
top = bed + rebaixo
section = [(hole, 0), (outer - 0.6, 0), (outer, 0.6), (outer, top),
           (r, top), (r, bed), (head, bed), (hole, 1.8), (hole, 0)]
a = revolve(section)
