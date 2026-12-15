import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "tmp/studio"
WORK.mkdir(parents=True, exist_ok=True)
with (ROOT / "Produtos/datasets/slicer_pricing_dataset.csv").open(encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))

samples = {}
for file in sorted((ROOT / "catalog/products").glob("*.json")):
    product = json.loads(file.read_text(encoding="utf8"))
    if product["status"] != "active":
        continue
    for variant in product["variants"]:
        if not variant["public"]:
            continue
        cad = variant["cad"]
        script = cad["script"]
        indices = {"Sapata_Esferica.gh": ["176"], "Sapata_Treno_Quadrada.gh": ["17", "481"]}
        for index in indices.get(Path(script).name, ["01"]):
            (row,) = [
                r for r in rows if r["source_gh"] == script and r["sample_id"].endswith("__v" + index)
            ]
            assert row["variant_slug"] == variant["id"] and row["slice_status"] == "ok"
            # Early screw samples recorded the hole size only in the slider log.
            if "diametroParafuso" in cad["sliderOrder"] and not row["diametroParafuso"]:
                sliders = dict(item.split("=") for item in row["slider_values"].split("; "))
                row["diametroParafuso"] = sliders["Diam_Parafuso"]
            values = {k: float(row[k]) for k in cad["sliderOrder"]}
            key = product["productId"]
            if len(product["variants"]) > 1:
                key += "-" + variant["id"]
            if "quantidadePinos" in values:
                key += "-" + str(int(values["quantidadePinos"]))
            samples[key] = {
                "productId": product["productId"],
                "variantId": variant["id"],
                "modelVersion": cad["modelVersion"],
                "script": script,
                "ghSha256": hashlib.sha256((ROOT / script).read_bytes()).hexdigest(),
                "sampleId": row["sample_id"],
                "parameters": values,
                "boundsMm": [round(float(row["bbox_" + k]), 4) for k in "xyz"],
                "volumeMm3": round(float(row["volume_model_units3"]), 4),
            }
(WORK / "samples.json").write_text(json.dumps(samples, indent=2) + "\n", encoding="utf8")
