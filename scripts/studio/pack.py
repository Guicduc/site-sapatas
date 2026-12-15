"""Encode the Cycles frames and build the review index. No application imports."""

import json
import subprocess
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[2]
work = root / "tmp/studio"
media = root / "public/products/studio"
review = root / "docs/catalog/studio"
samples = json.loads((work / "samples.json").read_text())
spots = json.loads((work / "spots.json").read_text())


def check_image(name, size=(1440, 1080)):
    with Image.open(media / name) as image:
        image.load()
        assert image.format == "WEBP" and image.size == size, name
    return "/products/studio/" + name


def encode(key):
    path = media / (key + "-instalacao.mp4")
    frames = work / key
    for i in range(96):
        with Image.open(frames / f"{i:03d}.png") as frame:
            assert frame.size == (960, 720), (key, i)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-framerate",
            "24",
            "-i",
            str(frames / "%03d.png"),
            "-frames:v",
            "96",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(path),
        ],
        check=True,
    )
    probe = subprocess.check_output(
        ["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-of", "json", str(path)]
    )
    (video,) = json.loads(probe)["streams"]
    assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
    assert video["nb_read_frames"] == "96" and float(video["duration"]) == 4
    return "/products/studio/" + path.name


for spot in spots:
    assert all(0 < spot[a] < 1 for a in "xy")
    spot["productId"] = samples[spot["key"]]["productId"]
    spot["variantId"] = samples[spot["key"]]["variantId"]

index = {
    "cover": {
        "src": check_image("essencial.webp", (2208, 1242)),
        "alt": "Sapatas montadas em madeira e metal, com ponteiras redonda, esférica e oblonga e sapata U soltas.",
        "spots": spots,
    },
    "samples": samples,
}
for key, sample in samples.items():
    print(key, flush=True)
    product = sample["productId"]
    sample["media"] = {
        "family": check_image(product + "-family.webp"),
        "product": check_image(key + "-hero.webp"),
        "usage": check_image(key + "-uso.webp"),
        "installation": encode(key),
    }
(review / "index.json").write_text(
    json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n"
)

# Lightweight contact sheet for GitHub reviews only. Storefront videos stay independent.
inputs, filters, labels = [], [], []
for i, suffix in enumerate(
    (
        "tubo-redondo",
        "lisa-quadrada-haste",
        "u-haste",
        "treno-quadrada-com-pinos-2",
        "com-parafuso-redonda",
        "esferica",
    )
):
    inputs.extend(["-i", str(media / f"sapata-{suffix}-instalacao.mp4")])
    filters.append(f"[{i}:v]fps=8,scale=224:168:flags=lanczos[v{i}]")
    labels.append(f"[v{i}]")
filters.extend(
    [
        "".join(labels)
        + "xstack=inputs=6:layout=0_0|228_0|456_0|0_172|228_172|456_172:fill=white,split[a][b]",
        "[a]palettegen=max_colors=128[p]",
        "[b][p]paletteuse=dither=none",
    ]
)
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        *inputs,
        "-filter_complex",
        ";".join(filters),
        "-loop",
        "0",
        str(review / "instalacao.gif"),
    ],
    check=True,
)
