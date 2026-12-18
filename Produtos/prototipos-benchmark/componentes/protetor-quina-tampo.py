# Original corner guard. Sweep a continuous clip section around two edges of a tabletop.
import math
import Rhino.Geometry as rg

p = parede
r = raioTampo
reach = aba + r
gap = p + espessuraTampo
lip = 1.5
# The bottom of this print becomes the visible top rim after installation.
# Inside the clip, the lip grows inward at 45 degrees and leaves the full table thickness free.
section = [(-p, 0), (6, 0), (6, p), (0, p), (0, gap),
           (lip, gap + lip), (lip, gap + lip + 1.5), (-p, gap + lip + 1.5),
           (-p, gap), (-p, p)]
cap = [(0, 1, 2), (0, 2, 3), (0, 3, 9), (9, 3, 4), (9, 4, 8),
       (8, 4, 5), (8, 5, 6), (8, 6, 7)]
mesh = rg.Mesh()
points = {}


def vertex(x, y, z):
    key = tuple(round(v, 7) for v in (x, y, z))
    if key not in points:
        points[key] = mesh.Vertices.Add(*key)
    return points[key]


def rail(offset, z):
    indices = [vertex(reach, offset, z)]
    for i in range(33):
        angle = -math.pi / 2 - math.pi * i / 64
        if offset < r:
            x = r + (r - offset) * math.cos(angle)
            y = r + (r - offset) * math.sin(angle)
        else:
            x = y = offset
        indices.append(vertex(x, y, z))
    return indices + [vertex(offset, reach, z)]


def triangle(i, j, k):
    if len(set((i, j, k))) == 3:
        mesh.Faces.AddFace(i, j, k)


rails = [rail(offset, z) for offset, z in section]
for i, row in enumerate(rails):
    nxt = rails[(i + 1) % len(rails)]
    for j in range(len(row) - 1):
        triangle(row[j], row[j + 1], nxt[j + 1])
        triangle(row[j], nxt[j + 1], nxt[j])
for i, j, k in cap:
    triangle(rails[i][0], rails[j][0], rails[k][0])
    triangle(rails[k][-1], rails[j][-1], rails[i][-1])
mesh.UnifyNormals()
if mesh.SolidOrientation() == -1:
    mesh.Flip(True, True, True)
mesh.Normals.ComputeNormals()
mesh.Compact()
a = mesh
