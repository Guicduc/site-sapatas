"""Blender 5.1, Cycles. Scene coordinates in millimetres."""

import json
import sys
from math import cos, pi, radians, sin
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
work = root / "tmp/studio"
samples = json.loads((work / "samples.json").read_text())
args = sys.argv[sys.argv.index("--") + 1 :]
proof = "proof" in args
output = work / "proof" if proof else root / "public/products/studio"
output.mkdir(exist_ok=True)
scene = bpy.context.scene
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == "OPTIX"
scene.render.engine = "CYCLES"
scene.cycles.device = "GPU"
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPTIX"
scene.cycles.use_adaptive_sampling = False
scene.render.use_persistent_data = True
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.28, 0.29, 0.31, 1)


def material(name, color, roughness=0.48, metallic=0, texture=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*color, 1)
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Metallic"].default_value = metallic
    if not texture:
        return m

    def node(kind, **values):
        n = tree.nodes.new("ShaderNode" + kind)
        for key, value in values.items():
            n.inputs[key].default_value = value
        return n

    def link(a, b, socket, source=0):
        tree.links.new(a.outputs[source], b.inputs[socket])

    coords = node("TexCoord")
    noise = node("TexNoise", Scale=12, Detail=2)
    link(coords, noise, 0, "Object")
    grain = node("Bump", Strength=0.58, Distance=0.035)
    link(noise, grain, "Height")
    if texture == "TPU":
        # 0.20 mm layer pitch in local coordinates. Only shading changes.
        layer = node("VectorMath")
        layer.operation = "DOT_PRODUCT"
        layer.inputs[1].default_value = (0, 0, 10 * pi)
        link(coords, layer, 0, "Object")
        wave = node("Math")
        wave.operation = "SINE"
        link(layer, wave, 0, "Value")
        ridges = node("Bump", Strength=0.37, Distance=0.011)
        link(wave, ridges, "Height")
        link(grain, ridges, "Normal")
        link(ridges, bs, "Normal")
    elif texture == "wood":
        stretch = node("VectorMath")
        stretch.operation = "MULTIPLY"
        stretch.inputs[1].default_value = (0.38, 0.65, 0.017)
        link(coords, stretch, 0, "Object")
        fibers = node("TexNoise", Scale=1, Detail=4, Roughness=0.64, Distortion=0.35)
        link(stretch, fibers, 0)
        ramp = node("ValToRGB")
        for stop, pos, rgb in zip(
            ramp.color_ramp.elements, (0.22, 0.76), ((0.148, 0.056, 0.022), (0.57, 0.315, 0.136))
        ):
            stop.position = pos
            stop.color = (*rgb, 1)
        link(fibers, ramp, "Fac")
        link(ramp, bs, "Base Color")
        link(grain, bs, "Normal")
    else:
        link(grain, bs, "Normal")
    return m


black = material("Preto", (0.019, 0.021, 0.024), 0.47, texture="TPU")
grey = material("Cinza", (0.168, 0.17, 0.176), 0.44, texture="TPU")
white = material("Branco", (0.92, 0.915, 0.90), 0.44, texture="TPU")
brown = material("Marrom", (0.135, 0.064, 0.039), 0.445, texture="TPU")
oak = material("Carvalho", (0.55, 0.39, 0.21), texture="wood")
enamel = material("Esmalte", (0.365, 0.34, 0.305), 0.295, 0.28, "metal")
steel = material("Aço", (0.52, 0.51, 0.49), 0.23, 0.91)
paper = material("Estúdio", (0.75, 0.694, 0.59), 0.76)


def add(name, data, position):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    return obj


def studio(width=1440, height=1080):
    global cam, floor
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    scene.render.resolution_x = width // 2 if proof else width
    scene.render.resolution_y = height // 2 if proof else height
    scene.cycles.samples = 6 if proof else 48
    cam = scene.camera = add("Camera", bpy.data.cameras.new("Camera"), (0, 0, 0))
    cam.data.type = "ORTHO"
    cam.data.clip_end = 3000
    bpy.ops.mesh.primitive_plane_add(size=5000)
    floor = bpy.context.object
    floor.data.materials.append(paper)
    for xyz, size, panel_height, energy, color in (
        ((-112, -55, 145), 74, 92, 665000, (1, 0.93, 0.84)),
        ((45, 100, 102), 125, 38, 215000, (0.89, 0.95, 1)),
        ((125, -60, 42), 26, 95, 70000, (1, 0.98, 0.94)),
    ):
        light = add("Softbox", bpy.data.lights.new("Softbox", "AREA"), xyz)
        light.data.shape = "RECTANGLE"
        light.data.size = size
        light.data.size_y = panel_height
        light.data.energy = energy
        light.data.color = color
        light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()


def view(angle, width, target=(0, 0, 0), yaw=0):
    cam.rotation_euler = (radians(90 - angle), 0, radians(yaw))
    cam.location = Vector(target) + cam.rotation_euler.to_matrix() @ Vector((0, 0, 480))
    cam.data.ortho_scale = width


def save(name, movie=False):
    scene.render.image_settings.file_format = "PNG" if movie or proof else "WEBP"
    scene.render.image_settings.quality = 92
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str((work if movie and not proof else output) / name)
    bpy.ops.render.render(write_still=True)


def part(key, color=black, x=0, y=0, angle=0, invert=False):
    data = json.loads((work / (key + ".json")).read_text())
    vertices = np.array(data["vertices"])
    low, high = vertices.min(axis=0), vertices.max(axis=0)
    vertices -= (high + low) / 2
    vertices[:, 2] += (high[2] - low[2]) / 2
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(vertices.tolist(), [], data["faces"])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
    assert all(edge.is_manifold for edge in bm.edges), key
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.calc_face_angle() < radians(32)
    bm.to_mesh(mesh)
    bm.free()
    obj = add(key, mesh, (x, y, high[2] - low[2] if invert else 0))
    obj.rotation_euler = (pi if invert else 0, 0, radians(angle))
    obj.data.materials.append(color)
    return obj


def frame(parts, angle, margin=1.27):
    # Fit the projected silhouettes, including the inside of inverted shoes.
    view(angle, 1)
    bpy.context.view_layer.update()
    points = []
    for obj in parts:
        matrix = np.array(cam.rotation_euler.to_matrix().transposed().to_4x4() @ obj.matrix_world)
        v = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", v)
        points.append(v.reshape(-1, 3) @ matrix[:2, :3].T + matrix[:2, 3])
    xy = np.vstack(points)
    w, h = np.ptp(xy, axis=0)
    center = (xy.min(axis=0) + xy.max(axis=0)) / 2
    target = cam.rotation_euler.to_matrix() @ Vector((*center, 0))
    view(angle, max(w, h * 4 / 3) * margin, target)


def solo(key):
    studio()
    treno = "treno" in key
    tilt = 62 if treno or "sapata-u" in key else 36 if "lisa" in key or "parafuso" in key else 29
    obj = part(
        key,
        grey if "sapata-u" in key or treno else black,
        angle=-44 if treno else -49 if "sapata-u" in key else -30,
        invert="parafuso" in key,
    )
    frame([obj], tilt, 1.36)
    save(key + "-hero")


if "solos" in args:
    for key in samples:
        solo(key)


def family(product):
    studio()
    keys = [k for k, item in samples.items() if item["productId"] == product]
    first = keys[0]
    last = keys[-1]
    w, d, h = samples[first]["boundsMm"]
    if "treno" in product or product == "sapata-u":
        pitch = (w if "treno" in product else d) * 1.23
        angle = -23 if "treno" in product else 67
        pieces = [
            part(key, color, i * pitch * 0.92, -i * pitch * 0.39, angle)
            for i, key, color in zip((-1, 0, 1), (last, keys[1], first), (brown, grey, black))
        ]
        frame(pieces, 64, 1.19)
    else:
        # A staggered set of four. Show both faces of the countersunk version.
        screw = "parafuso" in product
        tilt = 43 if h < 10 else 33
        pieces = []
        for i, (u, v, color) in enumerate(((0, 1, white), (-1, 0, grey), (1, 0, brown), (0, -1, black))):
            a = radians(31)
            x = 1.15 * (u * w * cos(a) + v * d * sin(a)) / 1.33
            y = 1.15 * (v * d * cos(a) - u * w * sin(a)) / 1.33
            if "quadrad" in product:
                u, v = ((0.5, 0.5), (-0.5, 0.5), (0.5, -0.5), (-0.5, -0.5))[i]
                x = 1.15 * w * (u * cos(a) + v * sin(a))
                y = 1.15 * d * (v * cos(a) - u * sin(a))
            if abs(w - d) > 1:
                # Keep the longer axis of oblong inserts along the diagonal.
                x = 1.08 * ((i % 2 - 0.5) * w * cos(a) + (i // 2 - 0.5) * d * -sin(a))
                y = 1.24 * ((i % 2 - 0.5) * w * sin(a) + (i // 2 - 0.5) * d * cos(a))
                x, y = -x, -y
            pieces.append(
                part(
                    last if i in (0, 3) else first,
                    color,
                    x,
                    y,
                    31 if abs(w - d) > 1 else -31,
                    screw and i != 1,
                )
            )
        frame(pieces, tilt, 1.18)
    save(product + "-family")


if "families" in args:
    for product in sorted({s["productId"] for s in samples.values()}):
        family(product)


# Furniture and loose hardware only. Product meshes always enter via part().
def profile(w, d, r, length, color):
    points = []
    for j, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(33):
            a = (j + i / 32) * pi / 2
            p = (sx * (w / 2 - r) + r * cos(a), sy * (d / 2 - r) + r * sin(a))
            if not points or (abs(points[-1][0] - p[0]) + abs(points[-1][1] - p[1])) > 0.0001:
                points.append(p)
    if r == w / 2:
        points.pop()
    n = len(points)
    verts = [(x, y, z) for z in (0, length) for x, y in points]
    faces = [list(reversed(range(n))), list(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    mesh = bpy.data.meshes.new("Perfil")
    mesh.from_pydata(verts, [], faces)
    obj = add("Perfil", mesh, (0, 0, 0))
    mesh.materials.append(color)
    return obj


def subtract(obj, cutter):
    mod = obj.modifiers.new("Abertura", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def finish(obj, radius):
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=radians(35))
    bevel = obj.modifiers.new("Arestas", "BEVEL")
    bevel.width = radius
    bevel.use_clamp_overlap = False
    bevel.segments = 4
    bevel.harden_normals = True
    return obj


def furniture(key, obj):
    w, d, h = samples[key]["boundsMm"]
    params = samples[key]["parameters"]
    treno, u = "treno" in key, key.startswith("sapata-u")
    wood = "lisa" in key or "parafuso" in key
    length = 400
    if treno:
        w = d = params["tamanhoBaseX"]
    if u:
        w = d = params["diametro"]
    if "oblongo" in key:
        w = params["tamanhoBaseX"]
    r = (3 if not wood else 1.8) if "quadrad" in key else d / 2
    leg = profile(w, d, r, length, oak if wood else enamel)
    if wood:
        if "diametroPescoco" in params:
            bore = profile(8.05, 8.05, 4.025, 16, oak)
            bore.location.z = -1
            subtract(leg, bore)
    else:
        wall = params.get("paredeTubo", 1.5)
        bore = profile(w - 2 * wall, d - 2 * wall, r - wall, length + 2, enamel)
        bore.location.z = -1
        subtract(leg, bore)
    if treno or u:
        count = int(params.get("quantidadePinos", int(key == "sapata-u-haste")))
        diameter = params.get("diametroFuro", 5.05)
        for i in range(count):
            hole = profile(diameter, diameter, diameter / 2, 6, enamel)
            hole.rotation_euler.x = pi / 2
            hole.location = (
                0,
                -d / 2 + 3,
                length / 2 + params["comprimento"] * ((i + 1) / (count + 1) - 0.5),
            )
            subtract(leg, hole)
        leg.rotation_euler.x = pi / 2
        leg.rotation_euler.z = obj.rotation_euler.z + (pi / 2 if u else 0)
        leg.location = obj.location + Vector(
            (
                -length / 2 * sin(leg.rotation_euler.z),
                length / 2 * cos(leg.rotation_euler.z),
                d / 2 + params["espessura"],
            )
        )
    else:
        leg.rotation_euler.z = obj.rotation_euler.z
        leg.location = obj.location + Vector(
            (0, 0, params.get("alturaBase", h - params.get("alturaPescoco", 0)))
        )
    return finish(leg, 0.26 if wood else 0.11)


def cover():
    studio(2208, 1242)
    view(28, 178, (0, 0, 14))
    spots = []

    def place(key, color, x, y, angle, mounted=False):
        obj = part(key, color, x, y, angle)
        if mounted:
            furniture(key, obj)
        z = 2 if mounted else samples[key]["boundsMm"][2] * 0.43
        if mounted and "quadrado" in key:
            y -= 15
        elif mounted:
            y -= 12
            z = 4
        p = cam.rotation_euler.to_matrix().transposed() @ (Vector((x, y, z)) - cam.location)
        spots.append(
            {
                "key": key,
                "mounted": mounted,
                "x": round(0.5 + p.x / 178, 4),
                "y": round(0.5 - p.y / (178 * 9 / 16), 4),
            }
        )

    place("sapata-lisa-redonda-haste", brown, -61, 49, 0, True)
    place("sapata-tubo-quadrado", black, 46, 58, -26, True)
    place("sapata-esferica", grey, -24, 16, 0)
    place("sapata-tubo-redondo", black, 9, -35, 0)
    place("sapata-u-sem-haste", white, -49, -43, -39)
    place("sapata-tubo-oblongo", brown, 55, -23, 31)
    save("essencial")
    if not proof:
        (work / "spots.json").write_text(json.dumps(spots, indent=2) + "\n")


if "cover" in args:
    cover()


def screw():
    # Separate countersunk hardware, Ø3 shank and a recessed cross.
    rings = [(2.84, 0.1), (1.43, 1.51), (1.43, 2), (1.04, 2.25), (1.04, 13), (0.04, 16)]
    n = 64
    verts = [(r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z) for r, z in rings for i in range(n)]
    faces = [list(range(n - 1, -1, -1)), list(range(len(verts) - n, len(verts)))]
    for j in range(len(rings) - 1):
        for i in range(n):
            k = j * n + i
            l = j * n + (i + 1) % n
            faces.append((k, l, l + n, k + n))
    mesh = bpy.data.meshes.new("Parafuso")
    mesh.from_pydata(verts, [], faces)
    obj = add("Parafuso", mesh, (0, 0, 0))
    for angle in (0, pi / 2):
        cut = profile(3.1, 0.56, 0.09, 1.8, steel)
        cut.location.z = -1
        cut.rotation_euler.z = angle
        subtract(obj, cut)
    finish(obj, 0.025)
    coil = bpy.data.curves.new("Rosca", "CURVE")
    coil.dimensions = "3D"
    coil.bevel_depth = 0.226
    coil.bevel_resolution = 2
    spline = coil.splines.new("POLY")
    spline.points.add(480)
    for i, p in enumerate(spline.points):
        a = i * 2 * pi / 40
        z = 2.15 + 1.1 * i / 40
        p.radius = min(1, (16 - z) / 3)
        r = 1.225 * p.radius
        p.co = (r * cos(a), r * sin(a), z, 1)
    thread = add("Rosca", coil, (0, 0, 0))
    thread.parent = obj
    thread.data.materials.append(steel)
    return obj


cove = material("Ciclorama", (0.60, 0.55, 0.48), 0.8)
cove.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.31, 0.28, 0.245, 1)
cove.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1


def backdrop():
    # Continuous cove, with room to look up at the underside during insertion.
    bpy.data.objects.remove(floor, do_unlink=True)
    path = (
        [(-180, 0)]
        + [(142 + 66 * sin(t * pi / 64), 66 - 66 * cos(t * pi / 64)) for t in range(33)]
        + [(208, 550)]
    )
    mesh = bpy.data.meshes.new("Fundo")
    mesh.from_pydata(
        [(x, y, z) for y, z in path for x in (-550, 550)],
        [],
        [(i, i + 1, i + 3, i + 2) for i in range(0, len(path) * 2 - 2, 2)],
    )
    mesh.shade_smooth()
    bg = add("Fundo", mesh, (0, 0, 0))
    mesh.materials.append(cove)
    return bg


def ease(t, start, end):
    u = min(1, max(0, (t - start) / (end - start)))
    return u * u * (3 - 2 * u)


def installation(key):
    studio(960, 720)
    bg = backdrop()
    treno = "treno" in key
    u = key.startswith("sapata-u")
    fastener = screw() if "parafuso" in key else None
    w, _, h = samples[key]["boundsMm"]
    shoe = part(key, grey if treno or u else black, angle=-65 if treno else 22 if u else -29)
    leg = furniture(key, shoe)
    seated = leg.location.z
    if u:
        # Temporary elastic opening of the two lips on the original mesh.
        shoe.shape_key_add(name="Repouso")
        flex = shoe.shape_key_add(name="Encaixe")
        for v in flex.data:
            v.co.y += (4 if v.co.y > 0 else -4) * ease(v.co.z, 8, 18)
    scene.cycles.samples = 6 if proof else 16
    (work / key).mkdir(exist_ok=True)
    for i in [0, 24, 46, 65, 95] if proof else range(96):
        t = i / 95
        if fastener:
            seat = ease(t, 0.08, 0.35)
            drive = ease(t, 0.34, 0.72)
            gap = (1 - seat) * 16
            fastener.location.z = -22 * (1 - drive)
            fastener.rotation_euler.z = 2 * pi * 10 * ease(drive, 0.46, 1)
            elevation = -24 - 12 * ease(t, 0, 0.37) + 51 * ease(t, 0.69, 0.94)
            width = max(w * 1.83, 78) - 16 * ease(t, 0.26, 0.56) + 5 * ease(t, 0.65, 0.94)
            center = -3 + 11 * ease(t, 0.4, 0.92)
            landing = ease(t, 0.82, 0.96)
        else:
            seat = ease(t, 0.24, 0.68)
            gap = (h + 26 if u else h + 21 if treno else h + 8) * (1 - seat)
            elevation = 16 - 31 * ease(t, 0, 0.31) + 31 * ease(t, 0.35, 0.84)
            width = max(w * 1.94, h * 2.6, 66) + (40 if treno else 14 if u or "tubo" in key else 0)
            width *= 1 - 0.24 * ease(t, 0.38, 0.91)
            center = (h * 0.66 + 5) * (1 - seat) + seat * (h * 0.42 + 5)
            if treno or u:
                elevation += (31 if u else 22) * (1 - ease(t, 0.065, 0.30)) + 9 * ease(t, 0.52, 0.93)
                center += (4 if u else 2) * (1 - seat)
            if "tubo" in key:
                center -= 5 * seat
            if "lisa" in key:
                center -= 2 * seat
            landing = ease(t, 0.58, 0.83)
            if u:
                flex.value = ease(gap, 0, 7.4) * (1 - ease(gap, 7.4, 15.3))
        leg.location.z = seated + gap
        bg.location.z = -205 * (1 - landing)
        yaw = -8 + 19 * ease(t, 0.03, 0.92)
        if treno or u:
            yaw -= (25 if u else 15) * (1 - ease(t, 0.01, 0.38)) + 23 * ease(t, 0.44, 0.9)
        view(elevation, width, (0, 0, center), yaw)
        save(f"{key}/{i:03d}", movie=True)
    if not proof:
        scene.cycles.samples = 48
        scene.render.resolution_x, scene.render.resolution_y = 1440, 1080
        save(key + "-uso")


if "motion" in args:
    selected = [k for k in samples if k in args]
    for key in selected or samples:
        installation(key)
