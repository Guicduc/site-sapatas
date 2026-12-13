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

r = diametro / 2.0 + 0.2
wall = 2.4
sole = 3.0
shoulder = sole + alturaGlide
# Two 45-degree slopes carry the lip in print and guide the existing glide into place.
tip = r - retencao
h = shoulder + retencao + 0.6
a = revolve([(r + wall - 0.6, 0), (r + wall, 0.6), (r + wall, h),
             (tip + 0.6, h), (tip, h - 0.6), (r, shoulder), (r, sole)])
