"""Build the offline approval viewer from solved samples, slice prices and the review order."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def build():
    pieces = {}
    for index in ROOT.glob("*/index.json"):
        for piece in json.loads(index.read_text(encoding="utf-8-sig")):
            pieces[piece["id"]] = piece
    with (ROOT / "precos.csv").open(encoding="utf-8-sig", newline="") as file:
        prices = list(csv.DictReader(file))
    with (ROOT / "ensaio-carga.csv").open(encoding="utf-8-sig", newline="") as file:
        trials = {r["peca"]: r for r in csv.DictReader(file) if r["configuracao"] == "default"}
    with (ROOT / "prioridades.tsv").open(encoding="utf-8", newline="") as file:
        ranking = list(csv.DictReader(file, delimiter="\t"))
    if len(ranking) != len(pieces) or {r["peca"] for r in ranking} != pieces.keys():
        raise ValueError("Every prototype needs one priority")
    entries = []
    for r in ranking:
        key = r["peca"]
        samples = [p for p in prices if p["peca"] == key]
        for artifact in (f"videos/{key}.mp4", f"definicoes/{key}.gh"):
            if not (ROOT / artifact).is_file():
                raise FileNotFoundError(artifact)
        if not {"min", "default", "max"} <= {p["configuracao"] for p in samples}:
            raise ValueError(f"Missing slice for {key}")
        entries.append(dict(**r, **pieces[key], prices=samples, trial=trials.get(key)))
    encoded = json.dumps(entries, ensure_ascii=False).replace("<", "\\u003c")
    template = (ROOT / "caderno.template.html").read_text(encoding="utf-8")
    (ROOT / "aprovacao.html").write_text(template.replace("/*DATA*/[]", encoded), encoding="utf-8")


if __name__ == "__main__":
    build()
