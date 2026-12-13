# -*- coding: utf-8 -*-
import math
import Rhino.Geometry as rg

radius = diametro / 2.0
top = espessura + alturaAro
# Revolve the section about Z. The lip engages above the rim of the existing foot.
section = [(0, 0), (radius + 1.4, 0), (radius + 2, 0.6),
           (radius + 2, top - 0.6), (radius + 1.4, top),
           (radius, top), (radius - 0.5, top - 0.5),
           (radius, top - 1), (radius, espessura), (0, espessura)]
curve = rg.PolylineCurve([rg.Point3d(r, 0, z) for r, z in section])
axis = rg.Line(rg.Point3d.Origin, rg.Point3d(0, 0, 1))
surface = rg.RevSurface.Create(curve, axis, 0, 2 * math.pi)
a = rg.Brep.CreateFromRevSurface(surface, True, True)
if a.SolidOrientation == rg.BrepSolidOrientation.Inward:
    a.Flip()
