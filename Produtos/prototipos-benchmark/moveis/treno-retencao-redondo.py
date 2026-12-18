import math
import Rhino.Geometry as rg


def prism(outline, height):
    wall = rg.Surface.CreateExtrusion(outline, rg.Vector3d(0, 0, height)).ToBrep()
    wall.Faces.SplitKinkyFaces()
    solid = wall.CapPlanarHoles(0.01)
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    return solid

# The XY profile is printed on one end. In use, its flat lower edge meets the floor.
r = diametro / 2.0 + 0.15
outer = r + espessura
center_y = r + 3.0
angle = anguloRetencao


def on_circle(radius, degrees):
    rad = math.radians(degrees)
    return rg.Point3d(radius * math.cos(rad), center_y + radius * math.sin(rad), 0)


left_inner = on_circle(r, 180 - angle)
right_inner = on_circle(r, angle)
right_tip = on_circle(outer, angle)
left_tip = on_circle(outer, 180 - angle)
right_flank = on_circle(outer, -35)
left_flank = on_circle(outer, 215)
right_foot = rg.Point3d(0.64 * outer, 0, 0)
left_foot = rg.Point3d(-0.64 * outer, 0, 0)
theta = math.radians(angle)
tip_radius = espessura / 2.0
mid_radius = r + tip_radius
# The two circular end caps are tangent to the bore and outer wall.
tip_x = mid_radius * math.cos(theta) - tip_radius * math.sin(theta)
tip_y = center_y + mid_radius * math.sin(theta) + tip_radius * math.cos(theta)
profile = rg.PolyCurve()
profile.Append(rg.Arc(left_inner, on_circle(r, 270), right_inner))
profile.Append(rg.Arc(right_inner, rg.Point3d(tip_x, tip_y, 0), right_tip))
profile.Append(rg.Arc(right_tip, on_circle(outer, 0), right_flank))
profile.Append(rg.Line(right_flank, right_foot))
profile.Append(rg.Line(right_foot, left_foot))
profile.Append(rg.Line(left_foot, left_flank))
profile.Append(rg.Arc(left_flank, on_circle(outer, 180), left_tip))
profile.Append(rg.Arc(left_tip, rg.Point3d(-tip_x, tip_y, 0), left_inner))
a = prism(profile, comprimento)
