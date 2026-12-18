"""Render approval MP4s from Grasshopper STL exports.

Requirements: Python 3.10+, numpy, Pillow, trimesh, moderngl, FFmpeg on PATH.
Run "python render.py" for all indexed pieces, or "python render.py some-id".
The camera keeps the same mm/pixel scale across the configurations. The
underside view fits each sample independently so small details stay visible.
"""

import argparse
import json
import math
import os
import subprocess
from functools import lru_cache
from pathlib import Path

import moderngl
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STATES = {"min": "Mínima", "default": "Padrão", "max": "Máxima"}
FPS = 24
FRAMES_PER_SAMPLE = 96
WIDTH, HEIGHT = 1280, 720
MAIN = (816, 510)
DETAIL = (392, 160)
PAPER = (246, 245, 241)
INK = (32, 42, 46)
MUTED = (78, 92, 95)
RULE = (204, 209, 205)
ACCENT = (34, 94, 132)

VERTEX = """
#version 330
in vec3 position;
in vec3 normal;
uniform mat3 camera;
uniform vec3 pivot;
uniform vec3 projection;
out vec3 face_normal;
void main() {
    vec3 view = camera * (position - pivot);
    gl_Position = vec4(view * projection, 1.0);
    face_normal = camera * normal;
}
"""
FRAGMENT = """
#version 330
in vec3 face_normal;
out vec4 fragment;
void main() {
    vec3 n = normalize(face_normal);
    vec3 key = normalize(vec3(-0.55, 0.70, 0.65));
    float light = 0.51 + 0.43 * dot(n, key) + 0.11 * max(n.z, 0.0);
    float sheen = 0.11 * pow(max(dot(n, normalize(key + vec3(0,0,1))), 0.0), 13);
    vec3 color = vec3(0.25, 0.51, 0.63) * clamp(light, 0.32, 1.15);
    fragment = vec4(color + sheen, 1.0);
}
"""


@lru_cache(maxsize=None)
def font(size, bold=False):
    for face in (("arialbd.ttf", "DejaVuSans-Bold.ttf") if bold else
                 ("arial.ttf", "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(face, size)
        except OSError:
            continue
    raise OSError("Install Arial or DejaVu Sans to render the Portuguese captions.")


def fitted_font(draw, content, size, max_width, bold=False):
    while size > 12 and draw.textlength(content, font=font(size, bold)) > max_width:
        size -= 1
    return font(size, bold)


def number(value):
    return f"{value:g}".replace(".", ",")


def basis(azimuth, elevation):
    a, e = math.radians(azimuth), math.radians(elevation)
    return np.array([[-math.sin(a), math.cos(a), 0],
                     [-math.sin(e)*math.cos(a), -math.sin(e)*math.sin(a), math.cos(e)],
                     [math.cos(e)*math.cos(a), math.cos(e)*math.sin(a), math.sin(e)]],
                    dtype="f4")


class Viewport:
    def __init__(self, ctx, size):
        self.size = size
        self.ctx = ctx
        self.multisampled = ctx.simple_framebuffer(size, samples=min(4, ctx.max_samples))
        self.target = ctx.simple_framebuffer(size)

    def render(self, mesh, camera, scale):
        width, height = self.size
        program = mesh.program
        program["camera"].write(camera.T.astype("f4").tobytes())
        program["pivot"].value = tuple(mesh.pivot)
        program["projection"].value = (scale * 2 / width, scale * 2 / height, -0.9 / mesh.radius)
        self.multisampled.use()
        self.multisampled.clear(*(c / 255 for c in PAPER))
        mesh.vao.render(moderngl.TRIANGLES)
        self.ctx.copy_framebuffer(self.target, self.multisampled)
        return Image.frombytes("RGB", self.size, self.target.read(components=3)).transpose(
            Image.Transpose.FLIP_TOP_BOTTOM)


class Sample:
    def __init__(self, ctx, program, folder, row, title):
        state = row["sample"]
        surface = trimesh.load_mesh(folder / f"{state}.stl", process=False)
        if surface.is_empty or not np.isfinite(surface.vertices).all():
            raise ValueError(f"Empty or non-finite mesh: {folder.name}/{state}")
        if not np.allclose(surface.extents, row["bbox_mm"], atol=0.055, rtol=0):
            raise ValueError(f"STL dimensions differ from the recorded export: {folder.name}/{state}")
        vertices = surface.vertices[surface.faces]
        normals = np.repeat(surface.face_normals[:, None, :], 3, axis=1)
        self.buffer = ctx.buffer(np.concatenate((vertices, normals), axis=2).astype("f4").tobytes())
        self.program = program
        self.vao = ctx.vertex_array(program, [(self.buffer, "3f 3f", "position", "normal")])
        self.pivot = surface.bounds.mean(axis=0)
        offsets = vertices.reshape(-1, 3) - self.pivot
        self.radius = np.linalg.norm(offsets, axis=1).max()
        self.plan_radius = np.linalg.norm(offsets[:, :2], axis=1).max()
        self.half_height = surface.extents[2] / 2
        self.state = state
        self.title = title
        self.values = row["values"]

    def scale(self, size, elevation):
        elevation = abs(math.radians(elevation))
        height = self.plan_radius * math.sin(elevation) + self.half_height * math.cos(elevation)
        return 0.87 * min(size[0] / (2*self.plan_radius), size[1] / (2*height))

    def release(self):
        self.vao.release()
        self.buffer.release()


def configurations(folder, parameters):
    rows = json.loads((folder / "medidas.json").read_text(encoding="utf-8-sig"))
    records = {row["sample"]: row for row in rows}
    for row in rows:
        if row["values"].keys() != {p["key"] for p in parameters}:
            raise ValueError(f"Incomplete or unexpected parameters in {folder}")
    sequence = [(records["min"], STATES["min"]), (records["default"], STATES["default"])]
    # For isolated adjustments choose the angle first, then dimensional inputs
    # in their original UI order. Load the solved values for the displayed mesh.
    ordered = sorted(parameters, key=lambda p: p["unit"] != "°")
    for p in ordered:
        row = records.get(p["key"] + "-max")
        if row and row["values"] not in (records[s]["values"] for s in STATES):
            sequence.append((row, p["label"]))
            if len(sequence) == 4:
                break
    return sequence + [(records["max"], STATES["max"])]


def layout(piece, sample, index, count, scale):
    image = Image.new("RGB", (WIDTH, HEIGHT), PAPER)
    d = ImageDraw.Draw(image)
    d.text((35, 22), "Baseforma   /   Aprovação de protótipo", font=font(19), fill=MUTED)
    d.text((34, 51), piece["title"], font=fitted_font(d, piece["title"], 36, 1000, True), fill=INK)
    d.text((1246, 47), f"{index + 1} de {count}", font=font(18), fill=MUTED, anchor="ra")
    d.line((34, 111, 1246, 111), fill=RULE, width=2)
    d.line((852, 136, 852, 650), fill=RULE, width=2)
    context = "Configuração" if sample.state in STATES else "Medida alterada em relação ao padrão"
    d.text((875, 135), context, font=font(17), fill=MUTED)
    d.text((874, 162), sample.title, font=fitted_font(d, sample.title, 33, 370, True), fill=ACCENT)

    parameters = piece["parameters"]
    row_height = min(52, 235 / len(parameters))
    for i, p in enumerate(parameters):
        y = round(221 + i * row_height)
        raw = sample.values[p["key"]]
        unit = p.get("unit", "mm")
        value = f"{number(raw)}{unit}" if unit in ("°", "%") else f"{number(raw)} {unit}".strip()
        label_width = 365 - d.textlength(value, font=font(20, True)) - 17
        d.text((875, y), p["label"], font=fitted_font(d, p["label"], 19, label_width), fill=INK)
        individual = sample.state == p["key"] + "-max"
        d.text((1246, y), value, font=font(20, True), fill=ACCENT if individual else INK, anchor="ra")
        left, right = 876, 1244
        ly = y + min(31, round(row_height)-6)
        fraction = (raw-p["min"]) / (p["max"]-p["min"]) if p["max"] != p["min"] else 0
        handle = round(left + fraction * (right-left))
        d.line((left, ly, right, ly), fill=RULE, width=2)
        d.line((left, ly, handle, ly), fill=ACCENT, width=2)
        d.ellipse((handle-4, ly-4, handle+4, ly+4), fill=ACCENT)

    d.text((875, 469), "Face voltada à mesa de impressão", font=font(17), fill=MUTED)
    # The scale bar belongs only to the principal, constant-scale viewport.
    target_mm = 105 / scale
    power = 10 ** math.floor(math.log10(target_mm))
    bar_mm = max(v * power for v in (1, 2, 5, 10) if v * power <= target_mm)
    x, y, end = 39, 651, 39 + round(scale * bar_mm)
    d.line((x, y, end, y), fill=INK, width=2)
    for xpos in (x, end):
        d.line((xpos, y-4, xpos, y+3), fill=INK, width=2)
    d.text((end+9, y-9), f"{number(bar_mm)} mm", font=font(15), fill=MUTED)
    return image


def film(ctx, program, main_view, detail_view, root, piece, destination):
    folder = root / "amostras" / piece["id"]
    sequence = configurations(folder, piece["parameters"])
    samples = [Sample(ctx, program, folder, row, title) for row, title in sequence]
    output = destination / f"{piece['id']}.mp4"
    partial = output.with_suffix(".partial.mp4")
    scale = min(s.scale(MAIN, 30) for s in samples)
    args = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-f", "rawvideo",
            "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-",
            "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-threads", "3",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(partial)]
    try:
        with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
            for idx, sample in enumerate(samples):
                template = layout(piece, sample, idx, len(samples), scale)
                detail_scale = sample.scale(DETAIL, 38)
                segments = (WIDTH - 60) / len(samples)
                bar_width = round(segments) - 10
                labels = ImageDraw.Draw(template)
                for i, entry in enumerate(samples):
                    x = 35 + round(i * segments)
                    label_font = fitted_font(labels, entry.title, 17, bar_width - 4, i == idx)
                    labels.text((x, 684), entry.title, font=label_font,
                                fill=ACCENT if i == idx else MUTED)
                for n in range(FRAMES_PER_SAMPLE):
                    t = n / (FRAMES_PER_SAMPLE - 1)
                    # Start/end each turn at the same orientation for a clean size comparison.
                    azimuth = -56 + 360 * (t - math.sin(2*math.pi*t) / (2*math.pi))
                    frame = template.copy()
                    frame.paste(main_view.render(sample, basis(azimuth, 30), scale), (20, 126))
                    frame.paste(detail_view.render(sample, basis(azimuth + 175, -38), detail_scale),
                                (862, 496))
                    draw = ImageDraw.Draw(frame)
                    for i in range(len(samples)):
                        x = 35 + round(i * segments)
                        draw.line((x, 676, x+bar_width, 676), fill=RULE, width=2)
                        if i <= idx:
                            draw.line((x, 676, x+int(bar_width*(t if i == idx else 1)), 676),
                                      fill=ACCENT, width=3)
                    encoder.stdin.write(frame.tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError(f"FFmpeg failed for {piece['id']}")
        # Decode all frames before replacing a previously delivered video.
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(partial),
                        "-f", "null", "-"], check=True)
        os.replace(partial, output)
        print(f"{output.name}: {len(samples)*FRAMES_PER_SAMPLE} frames verified", flush=True)
    finally:
        partial.unlink(missing_ok=True)
        for mesh in samples:
            mesh.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="Piece IDs; default is all indexed pieces")
    parser.add_argument("--root", type=Path, default=ROOT, help="Directory with indexes and amostras")
    parser.add_argument("--output", type=Path, default=HERE, help="Destination for verified MP4s")
    args = parser.parse_args()
    indexed = {}
    for index in sorted(args.root.glob("*/index.json")):
        for piece in json.loads(index.read_text(encoding="utf-8-sig")):
            if piece["id"] in indexed:
                raise ValueError(f"Duplicate piece ID in {index}: {piece['id']}")
            indexed[piece["id"]] = piece
    if not indexed:
        parser.error("No piece indexes found")
    if set(args.ids) - indexed.keys():
        parser.error("Unknown piece ID: " + ", ".join(sorted(set(args.ids) - indexed.keys())))
    args.output.mkdir(parents=True, exist_ok=True)
    ctx = moderngl.create_standalone_context()
    ctx.enable(moderngl.DEPTH_TEST)
    program = ctx.program(vertex_shader=VERTEX, fragment_shader=FRAGMENT)
    main_view, detail_view = Viewport(ctx, MAIN), Viewport(ctx, DETAIL)
    for piece_id in args.ids or indexed:
        film(ctx, program, main_view, detail_view, args.root, indexed[piece_id], args.output)


if __name__ == "__main__":
    main()
