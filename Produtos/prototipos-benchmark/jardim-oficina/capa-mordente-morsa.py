import Rhino.Geometry as rg

# Print upside down on the top strap. In use the long, flat front faces the work.
strap = 2.6
front = 3.2
back = front + espessuraMordente + 0.15
outer = back + 2.4
short_end = strap + 9.0
long_end = strap + alturaProtecao

# The *back* wall flexes as its shallow continuous bead passes over the jaw.
pinch = back - interferencia
outline = [(0.7, 0), (outer - 0.7, 0), (outer, 0.7), (outer, short_end - 0.5),
           (outer - 0.5, short_end), (back, short_end), (pinch, short_end - 1.0),
           (pinch, short_end - 1.6), (back, short_end - 3.0), (back, strap),
           (front, strap), (front, long_end - 0.5), (front - 0.5, long_end),
           (0.5, long_end), (0, long_end - 0.5), (0, 0.7)]
pts = [rg.Point3d(x, -comprimento / 2.0, z) for x, z in outline]
profile = rg.PolylineCurve(pts + [pts[0]])
wall = rg.Surface.CreateExtrusion(profile, rg.Vector3d(0, comprimento, 0)).ToBrep()
wall.Faces.SplitKinkyFaces()
a = wall.CapPlanarHoles(0.01)
if a.SolidOrientation == rg.BrepSolidOrientation.Inward:
    a.Flip()
