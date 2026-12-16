import Rhino.Geometry as rg

r = diametro / 2.0
# The lower chamfer keeps the foot from catching on a saucer rim.
contour = rg.PolylineCurve([rg.Point3d(r - 1.0, 0, 0), rg.Point3d(r, 0, 1.0),
                           rg.Point3d(r, 0, altura)])
axis = rg.Line(rg.Point3d.Origin, rg.Point3d(0, 0, 1))
blank = rg.Brep.CreateFromRevSurface(rg.RevSurface.Create(contour, axis), True, True)
blank.Faces.SplitKinkyFaces()
if blank.SolidOrientation == rg.BrepSolidOrientation.Inward:
    blank.Flip()

# Both channels meet under the pot and drain through four open ends.
w = larguraCanal / 2.0
end = r + 2.0
outline = [(-w, -end), (w, -end), (w, -w), (end, -w), (end, w), (w, w),
           (w, end), (-w, end), (-w, w), (-end, w), (-end, -w), (-w, -w)]
pts = [rg.Point3d(x, y, altura - profundidadeCanal) for x, y in outline]
profile = rg.PolylineCurve(pts + [pts[0]])
wall = rg.Surface.CreateExtrusion(profile, rg.Vector3d(0, 0, profundidadeCanal + 1)).ToBrep()
wall.Faces.SplitKinkyFaces()
cutter = wall.CapPlanarHoles(0.01)
if cutter.SolidOrientation == rg.BrepSolidOrientation.Inward:
    cutter.Flip()
feet = rg.Brep.CreateBooleanDifference(blank, cutter, 0.01)
if not feet or len(feet) != 1 or not feet[0].IsSolid:
    raise ValueError("Nao foi possivel abrir os canais do apoio.")
a = feet[0]
