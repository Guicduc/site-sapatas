# A single extruded profile keeps every cable slot open and avoids coincident boolean faces.
import math
import Rhino.Geometry as rg

count = int(quantidadeCanais)
radius = (diametroCabo + 0.4) / 2.0
slot = max(1.2, min(0.65 * diametroCabo, diametroCabo - 1)) / 2.0
web = max(2.4, 0.35 * diametroCabo)
pitch = 2 * radius + web
margin = web + 1
width = 2 * margin + count * 2 * radius + (count - 1) * web
cy = alturaBase + radius
height = cy + radius + max(2, 0.3 * diametroCabo)
slot_top = cy + math.sqrt(radius * radius - slot * slot)
chamfer = 0.8
edge = min(2.0, margin * 0.5)
outline = rg.PolyCurve()
last = rg.Point3d(0, 0, 0)


def line(x, y):
    global last
    pt = rg.Point3d(x, y, 0)
    outline.Append(rg.Line(last, pt))
    last = pt


def arc(mx, my, x, y):
    global last
    pt = rg.Point3d(x, y, 0)
    outline.Append(rg.Arc(last, rg.Point3d(mx, my, 0), pt))
    last = pt


line(width, 0)
line(width, height-edge)
q = edge / math.sqrt(2)
arc(width-edge+q, height-edge+q, width-edge, height)
for i in reversed(range(count)):
    x = margin + radius + i * pitch
    line(x + slot + chamfer, height)
    line(x + slot, height - chamfer)
    line(x + slot, slot_top)
    arc(x, cy-radius, x-slot, slot_top)
    line(x - slot, height-chamfer)
    line(x - slot-chamfer, height)
line(edge, height)
arc(edge-q, height-edge+q, 0, height-edge)
line(0, 0)
a = rg.Surface.CreateExtrusion(outline, rg.Vector3d(0, 0, comprimento)).ToBrep()
a.Faces.SplitKinkyFaces()
a = a.CapPlanarHoles(0.01)
if a.SolidOrientation == rg.BrepSolidOrientation.Inward:
    a.Flip()
