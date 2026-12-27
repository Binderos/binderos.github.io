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
