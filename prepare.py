"""Validate the public translations, then pre-render the default text for offline readers."""
from html import escape
import json
from pathlib import Path
import re

from hashlib import sha256
from shutil import copyfile

languages = json.loads(Path("languages.json").read_text())
if not {"de", "en", "fr", "es", "it", "pt", "pl", "ru"} <= languages.keys():
    raise SystemExit("Missing required language")
fallback = json.loads(Path("en.json").read_text())
for code, name in languages.items():
    if not re.fullmatch("[a-z]{2,3}", code) or not name.strip():
        raise SystemExit("Invalid language")
    path = Path(code + ".json")
    text = json.loads(path.read_text())
    if text.keys() != fallback.keys() or not all(isinstance(s, str) and s.strip() for s in text.values()):
        raise SystemExit(f"Missing translation for {code}")
    copyfile(path, Path("public") / path.name)
screens = ("files", "software", "launcher", "tasks", "quick")
for key in screens:
    copyfile(f"images/{key}.png", f"public/images/{key}.png")
    if not fallback.get(key + "Alt"):
        raise SystemExit("Missing image description")
html = Path("index.html").read_text()
html = re.sub(r'(data-text="(\w+)">)[^<]*', lambda m: m[1] + escape(fallback[m[2]]), html)
html = re.sub(r'data-label="(\w+)"', lambda m: m[0] + ' aria-label="' + escape(fallback[m[1]]) + '"', html)
html = html.replace('content=""', 'content="' + escape(fallback["description"]) + '"')
html = html.replace('src="images/files.png" alt=""', 'src="images/files.png" alt="' + escape(fallback["filesAlt"]) + '"')
# Invalidate cached styles, scripts and screenshots together with their markup.
copyfile("images/binderos.svg", "public/images/binderos.svg")
for asset in ["images/binderos.svg", "site.js", "style.css", *[f"images/{key}.png" for key in screens]]:
    digest = sha256(Path(asset).read_bytes()).hexdigest()[:12]
    html = html.replace(f'"{asset}"', f'"{asset}?v={digest}"')
Path("public/index.html").write_text(html)


# A private preview never enables downloads. A broken pointer must fail before
# Pages replaces the last working site, even when edited outside the publisher.
def validate_download():
    from datetime import datetime
    from urllib.request import urlopen

    data = json.loads(Path("dev.json").read_text())
    releases = data["releases"]
    if not isinstance(releases, list):
        raise ValueError("Invalid release list")
    versions = {}
    for entry in releases or [data["preview"]]:
        version = entry["version"]
        match = re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-dev\.([1-9]\d*)", version, re.ASCII)
        if not match or entry["channel"] != "Dev":
            raise ValueError("Invalid Dev build")
        key = tuple(map(int, match.groups()))
        datetime.strptime(entry["built"], "%Y-%m-%dT%H:%M:%SZ")
        if (key in versions or type(entry["bytes"]) is not int or entry["bytes"] <= 0
                or not re.fullmatch("[a-f0-9]{64}", entry["sha256"])
                or not isinstance(entry["changes"]["en"], list) or not entry["changes"]["en"]
                or not all(isinstance(s, str) and s.strip() for s in entry["changes"]["en"])):
            raise ValueError("Invalid or duplicate release metadata")
        versions[key] = entry
    if not releases:
        return
    current = versions[max(versions)]
    version = current["version"]
    tag = "v" + version
    if not (Path("compliance") / tag / "index.html").is_file():
        raise ValueError("Missing sources and license page")
    base = "https://github.com/Binderos/binderos.github.io/releases/download/" + tag + "/"
    filename = "BinderOS-" + version + "-x86_64.iso"
    with urlopen(base + filename + ".sha256", timeout=60) as checksum:
        if checksum.read(512) != (current["sha256"] + "  " + filename + "\n").encode():
            raise ValueError("Unexpected checksum file")
    digest = sha256()
    size = 0
    with urlopen(base + filename, timeout=180) as iso:
        while chunk := iso.read(1024 * 1024):
            size += len(chunk)
            if size > current["bytes"]:
                raise ValueError("Oversized download")
            digest.update(chunk)
    if size != current["bytes"] or digest.hexdigest() != current["sha256"]:
        raise ValueError("Public ISO mismatch")


validate_download()
