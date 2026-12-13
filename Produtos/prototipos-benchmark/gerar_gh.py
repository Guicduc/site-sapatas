# -*- coding: utf-8 -*-
"""Run inside Rhino 7. Build self-contained Grasshopper files and solve the saved graphs."""
import codecs
import glob
import hashlib
import json
import os
import struct
import traceback
from decimal import Decimal

import clr
import Rhino
import System
from System.Drawing import PointF

ROOT = os.path.dirname(os.path.abspath(__file__))
PRODUCTION_GH = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "Produtos", "Scripts-GH")
GHPYTHON = System.Guid("410755b1-224a-4c1e-a407-bf32fb45ea7e")


def read_text(path):
    with codecs.open(path, "r", "utf-8-sig") as stream:
        return stream.read()


def write_json(path, data):
    with open(path + ".tmp", "w") as stream:
        json.dump(data, stream, indent=2, sort_keys=True)
    if os.path.isfile(path):
        System.IO.File.Replace(path + ".tmp", path, None)
    else:
        os.rename(path + ".tmp", path)


def file_digest(path):
    with open(path, "rb") as stream:
        return hashlib.sha256(stream.read()).hexdigest()


def ensure_dir(path):
    if not os.path.isdir(path):
        os.makedirs(path)
    return path


def decimal_net(value):
    return System.Decimal.Parse(str(value), System.Globalization.CultureInfo.InvariantCulture)


def set_control(control, p, value):
    if hasattr(control, "SetSliderValue"):
        control.SetSliderValue(decimal_net(value))
        actual = float(control.CurrentValue.ToString(System.Globalization.CultureInfo.InvariantCulture))
    else:
        matches = [i for i, item in enumerate(control.ListItems) if abs(float(item.Expression) - value) < 1e-7]
        if len(matches) != 1:
            raise ValueError("Outside configured options: " + p["key"])
        control.SelectItem(matches[0])
        actual = float(control.SelectedItems[0].Expression)
    if abs(actual - value) > 1e-7:
        raise ValueError("Slider value mismatch: " + p["key"])
    control.ExpireSolution(False)


def make_control(G, p, value=None):
    # Sempre slider numerico: e o unico controle que o export do dataset
    # (Produtos/scripts/gh_export_variations.py) sabe variar. O passo do
    # configurador (0,5; 0,2; 2) e respeitado pelo amostrador e pelo site.
    step = Decimal(str(p["step"]))
    places = max(0, -step.normalize().as_tuple().exponent)
    c = G.Kernel.Special.GH_NumberSlider()
    c.Slider.DecimalPlaces = places
    c.Slider.Maximum = decimal_net(p["max"])
    c.Slider.Minimum = decimal_net(p["min"])
    c.NickName = p["key"]
    c.Description = p["label"] + " (" + p["unit"] + ")"
    set_control(c, p, p["default"] if value is None else value)
    return c


def place(doc, obj, x, y):
    obj.CreateAttributes()
    obj.Attributes.Pivot = PointF(x, y)
    doc.AddObject(obj, False)


def build_definition(G, spec, source, destination, overrides=None):
    doc = G.Kernel.GH_Document()
    try:
        script = G.Instances.ComponentServer.EmitObject(GHPYTHON)
        script.NickName = spec["title"]
        params = spec["parameters"]
        while script.Params.Input.Count < len(params):
            extra = script.CreateParameter(G.Kernel.GH_ParameterSide.Input, script.Params.Input.Count)
            script.Params.RegisterInputParam(extra)
        while script.Params.Input.Count > len(params):
            script.Params.UnregisterInputParameter(script.Params.Input[script.Params.Input.Count-1], True)
        for i, p in enumerate(params):
            port = script.Params.Input[i]
            port.NickName = p["key"]
            control = make_control(G, p, (overrides or {}).get(p["key"]))
            place(doc, control, 30, 50 + i * 38)
            port.AddSource(control)
        script.Params.OnParametersChanged()
        script.Code = read_text(source)
        place(doc, script, 420, 65)
        output = G.Kernel.Parameters.Param_Geometry()
        output.NickName = "EXPORT_3MF"
        output.AddSource(script.Params.Output[script.Params.Output.Count - 1])
        script.Hidden = True
        place(doc, output, 660, 65)
        if not G.Kernel.GH_DocumentIO(doc).SaveQuiet(destination):
            raise IOError("Could not save " + destination)
    finally:
        doc.Dispose()


def write_stl(path, geometry):
    rg = Rhino.Geometry
    if not geometry.IsValid or not geometry.IsSolid:
        raise ValueError("CAD output must be one valid closed solid")
    if isinstance(geometry, rg.Mesh):
        mesh = geometry.DuplicateMesh()
    else:
        options = rg.MeshingParameters.QualityRenderMesh
        options.Tolerance = 0.035
        mesh = rg.Mesh()
        for face_mesh in rg.Mesh.CreateFromBrep(geometry, options):
            mesh.Append(face_mesh)
    mesh.Vertices.CombineIdentical(True, True)
    mesh.Faces.ConvertQuadsToTriangles()
    mesh.Faces.CullDegenerateFaces()
    mesh.Compact()
    if not mesh.IsValid or not mesh.IsClosed or mesh.DisjointMeshCount != 1:
        raise ValueError("Open, invalid or disconnected STL")
    mesh.UnifyNormals()
    if mesh.SolidOrientation() == -1:
        mesh.Flip(True, True, True)
    if mesh.SolidOrientation() != 1:
        raise ValueError("STL orientation is indeterminate")
    bbox = mesh.GetBoundingBox(True)
    if abs(bbox.Min.Z) > 0.05:
        raise ValueError("Print orientation must sit on Z=0: " + str(bbox.Min.Z))
    mesh.FaceNormals.ComputeFaceNormals()
    with open(path, "wb") as stream:
        stream.write(struct.pack("<80sI", b"Baseforma Grasshopper mm", mesh.Faces.Count))
        for i in range(mesh.Faces.Count):
            f = mesh.Faces[i]
            n = mesh.FaceNormals[i]
            vertices = [mesh.Vertices[j] for j in (f.A, f.B, f.C)]
            coords = [n.X, n.Y, n.Z] + [v for pt in vertices for v in (pt.X, pt.Y, pt.Z)]
            stream.write(struct.pack("<12fH", *(coords + [0])))
    return [round(v, 3) for v in (bbox.Diagonal.X, bbox.Diagonal.Y, bbox.Diagonal.Z)]


def configurations(spec):
    params = spec["parameters"]
    defaults = {p["key"]: p["default"] for p in params}
    for level in ("min", "default", "max"):
        yield level, {p["key"]: p[level] for p in params}
    for p in params:
        for level in ("min", "max"):
            if p[level] != p["default"]:
                varied = dict(defaults)
                varied[p["key"]] = p[level]
                yield p["key"] + "-" + level, varied
    custom = os.environ.get("BF_MEDIDAS", "")
    batches = [("pesquisa", spec.get("amostrasPesquisa", []))]
    if custom:
        batches.append(("medida", json.loads(read_text(custom))))
    for prefix, requested in batches:
        if prefix == "pesquisa" and not requested:
            continue
        if not isinstance(requested, list) or not requested:
            raise ValueError("Medidas must contain a non-empty JSON array")
        for i, values in enumerate(requested):
            if not isinstance(values, dict) or set(values) != set(defaults):
                raise ValueError("Expected exactly: " + ", ".join(sorted(defaults)))
            for p in params:
                v = values[p["key"]]
                if isinstance(v, bool) or not isinstance(v, (int, long, float)):
                    raise ValueError("Expected a number: " + p["key"])
                ticks = (Decimal(str(v)) - Decimal(str(p["min"]))) / Decimal(str(p["step"]))
                if not p["min"] <= v <= p["max"] or ticks != ticks.to_integral_value():
                    raise ValueError("Outside range or step: " + p["key"])
            yield "%s-%03d" % (prefix, i + 1), values


def export_samples(G, spec, gh_path, output):
    io = G.Kernel.GH_DocumentIO()
    if not io.Open(gh_path):
        raise IOError("Failed to reopen " + gh_path)
    doc = io.Document
    try:
        doc.Enabled = True
        objects = {obj.NickName: obj for obj in doc.Objects}
        rows = []
        gh_digest = file_digest(gh_path)
        for label, values in configurations(spec):
            for p in spec["parameters"]:
                set_control(objects[p["key"]], p, values[p["key"]])
            doc.NewSolution(True)
            result = list(objects["EXPORT_3MF"].VolatileData.AllData(True))
            if len(result) != 1 or result[0] is None:
                messages = objects[spec["title"]].RuntimeMessages(G.Kernel.GH_RuntimeMessageLevel.Error)
                raise ValueError(label + ": " + " / ".join(messages))
            geom = result[0].ScriptVariable()
            stl_path = os.path.join(output, label + ".stl")
            bbox = write_stl(stl_path, geom)
            rows.append(dict(sample=label, values=values, bbox_mm=bbox,
                             stl_sha256=file_digest(stl_path), gh_sha256=gh_digest))
        write_json(os.path.join(output, "medidas.json"), rows)
    finally:
        doc.Dispose()


def check_production(G, spec, gh_path):
    """Reabre a copia de producao e confere que EXPORT_3MF entrega um solido na medida padrao."""
    io = G.Kernel.GH_DocumentIO()
    if not io.Open(gh_path):
        raise IOError("Failed to reopen " + gh_path)
    doc = io.Document
    try:
        doc.Enabled = True
        doc.NewSolution(True)
        objects = {obj.NickName: obj for obj in doc.Objects}
        result = list(objects["EXPORT_3MF"].VolatileData.AllData(True))
        if len(result) != 1 or result[0] is None:
            raise ValueError(spec["id"] + ": copia de producao sem solido em EXPORT_3MF")
        geom = result[0].ScriptVariable()
        if not geom.IsValid or not geom.IsSolid:
            raise ValueError(spec["id"] + ": copia de producao com solido invalido")
    finally:
        doc.Dispose()


def main():
    gh = Rhino.RhinoApp.GetPlugInObject("Grasshopper")
    gh.RunHeadless()
    clr.AddReference("Grasshopper")
    import Grasshopper as G
    gh_folder = ensure_dir(os.path.join(ROOT, "definicoes"))
    selected = os.environ.get("BF_PROTOTIPO", "")
    count = 0
    for index in sorted(glob.glob(os.path.join(ROOT, "*", "index.json"))):
        for spec in json.loads(read_text(index)):
            name = spec["id"]
            if selected and name != selected:
                continue
            gh_path = os.path.join(gh_folder, name + ".gh")
            source = os.path.join(os.path.dirname(index), name + ".py")
            try:
                build_definition(G, spec, source, gh_path)
                if spec.get("ghFile"):
                    # Copia de producao: mesmos controles, com as chaves tecnicas
                    # (folga) fixadas no valor do manifesto.
                    production = os.path.join(PRODUCTION_GH, spec["ghFile"])
                    build_definition(G, spec, source, production, spec.get("technicalDefaults"))
                    check_production(G, spec, production)
                if os.environ.get("BF_SEM_AMOSTRAS", "") != "1":
                    export_samples(G, spec, gh_path, ensure_dir(os.path.join(ROOT, "amostras", name)))
            except:
                raise RuntimeError(name + "\n" + traceback.format_exc())
            count += 1
    if not count:
        raise ValueError("No matching prototypes")
    return count


if __name__ == "__main__":
    report = os.environ.get("BF_GH_RESULT") or os.path.join(ROOT, "resultado-gh.json")
    try:
        write_json(report, {"ok": True, "count": main()})
    except:
        write_json(report, {"ok": False, "error": traceback.format_exc()})
