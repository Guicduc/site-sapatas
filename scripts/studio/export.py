# Rhino 7 IronPython. Run in a fresh instance with the repository scripts on disk.
import io
import json
import os
import traceback

import Rhino

root = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
work = os.path.join(root, "tmp", "studio")
os.environ["TRACO_BASE_REPO"] = root
path = os.path.join(root, "Produtos", "scripts", "gh_export_variations.py")
# Reuse the production solver without running its batch (which replaces the dataset).
with io.open(path, encoding="utf8") as stream:
    src = stream.read().replace("# -*- coding: utf-8 -*-", "", 1)
src, entry, tail = src.rpartition("\nmain()")
assert entry and not tail.strip()
gh = {"__name__": "gh_studio", "__file__": path}
exec(compile(src, path, "exec"), gh)
gh["LOG_PATH"] = os.path.join(work, "export.log")
log = gh["log"]
grasshopper = gh["load_grasshopper"]()


def export(key, sample):
    path = os.path.join(root, sample["script"])
    cfg = gh["product_config_for_path"](path)
    doc = gh["open_gh_document"](grasshopper, path)
    sliders = gh["get_number_sliders"](doc)
    gh["solve"](doc)
    component, source, only_export = gh["select_export_component"](doc)
    if key == "sapata-u-haste":
        # The GH labels Comprimento/Espessura differ in case from the public keys.
        for slider in sliders:
            if slider.NickName in ("Comprimento", "Espessura"):
                slider.NickName = slider.NickName.lower()
    values = gh["apply_variation"](sliders, 0, 1, cfg, sample["parameters"])
    gh["solve"](doc)
    log(gh["format_slider_values"](values))
    solids = gh["collect_geometries"](component, only_export)
    geom = gh["final_export_geometry"](solids, source, key)
    geom = gh["add_base_shoe_neck_if_missing"](geom, cfg, values, key)
    bbox = geom.GetBoundingBox(True).Diagonal
    volume = geom.GetVolume()
    log("{} {} {} {}".format(key, source, bbox, volume))
    assert geom.IsSolid and abs(volume - sample["volumeMm3"]) < 0.1
    assert max(abs(a - b) for a, b in zip([bbox.X, bbox.Y, bbox.Z], sample["boundsMm"])) < 0.01
    params = Rhino.Geometry.MeshingParameters.Smooth
    params.Tolerance = 0.005
    params.MinimumEdgeLength = 0.001
    params.SimplePlanes = False
    params.JaggedSeams = False
    mesh = Rhino.Geometry.Mesh()
    for part in Rhino.Geometry.Mesh.CreateFromBrep(geom, params):
        mesh.Append(part)
    mesh.Faces.ConvertQuadsToTriangles()
    mesh.Vertices.CombineIdentical(True, True)
    mesh.Compact()

    data = {
        "vertices": [[float(v.X), float(v.Y), float(v.Z)] for v in mesh.Vertices],
        "faces": [[f.A, f.B, f.C] for f in mesh.Faces],
    }
    with open(os.path.join(work, key + ".json"), "w") as f:
        f.write(json.dumps(data))


with open(os.path.join(work, "samples.json")) as stream:
    samples = json.load(stream)
for key, sample in samples.items():
    try:
        export(key, sample)
    except Exception:
        log("ERROR {} {}".format(key, traceback.format_exc()))
        raise
log("Finished")
