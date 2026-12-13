import math
import Rhino.Geometry as rg


r = diametro / 2.0 + folga
wall = 2.4
angle = math.radians(angulo)
sine, cosine = math.sin(angle), math.cos(angle)
# The tube is cut square to its own axis. Its lowest edge sits 3 mm above the floor.
seat_z = 3.0 + r * sine
segments = 120
mesh = rg.Mesh()


def ring(radius, distance, flat_base=False):
    start = mesh.Vertices.Count
    for i in range(segments):
        theta = 2.0 * math.pi * i / segments
        radial = radius * math.cos(theta)
        x = distance * sine + radial * cosine
        z = seat_z + distance * cosine - radial * sine
        if flat_base:
            # Intersect the generator parallel to the leg with the floor.
            x -= z * sine / cosine
            z = 0.0
        mesh.Vertices.Add(x, radius * math.sin(theta), z)
    return start


def band(lower, upper):
    for i in range(segments):
        j = (i + 1) % segments
        mesh.Faces.AddFace(lower + i, lower + j, upper + j, upper + i)


bottom = ring(r + wall, 0.0, True)
outside = ring(r + wall, profundidade)
lip = ring(r + 0.6, profundidade)
mouth = ring(r, profundidade - 0.6)
seat = ring(r, 0.0)
band(bottom, outside)
band(outside, lip)
band(lip, mouth)
band(mouth, seat)
floor_center = mesh.Vertices.Add(-seat_z * sine / cosine, 0, 0)
seat_center = mesh.Vertices.Add(0, 0, seat_z)
for i in range(segments):
    j = (i + 1) % segments
    mesh.Faces.AddFace(floor_center, bottom + j, bottom + i)
    mesh.Faces.AddFace(seat_center, seat + i, seat + j)
mesh.Normals.ComputeNormals()
mesh.Compact()
a = mesh
