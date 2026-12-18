import Rhino.Geometry as rg


def revolve(section):
    curve = rg.PolylineCurve([rg.Point3d(r, 0, z) for r, z in section])
    axis = rg.Line(rg.Point3d.Origin, rg.Point3d(0, 0, 1))
    surface = rg.RevSurface.Create(curve, axis)
    solid = rg.Brep.CreateFromRevSurface(surface, True, True)
    solid.Faces.SplitKinkyFaces()
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    return solid

r = diametro / 2.0 + folga
h = profundidade + alturaBase
# The chamfer guides the tube into the 2.4 mm wall.
a = revolve([(r + 1.8, 0), (r + 2.4, 0.6), (r + 2.4, h),
             (r + 0.6, h), (r, h - 0.6), (r, alturaBase)])
