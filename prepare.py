"""Validate the public translations, then pre-render the default text for offline readers."""
from html import escape
import json
from pathlib import Path
import re

from hashlib import sha256
from shutil import copyfile

languages = json.loads(Path("languages.json").read_text())
if not {"de", "en"} <= languages.keys():
    raise SystemExit("Missing required language")
de = json.loads(Path("de.json").read_text())
for code, name in languages.items():
    if not re.fullmatch("[a-z]{2,3}", code) or not name.strip():
        raise SystemExit("Invalid language")
    path = Path(code + ".json")
    text = json.loads(path.read_text())
    if text.keys() != de.keys() or not all(isinstance(s, str) and s.strip() for s in text.values()):
        raise SystemExit(f"Missing translation for {code}")
    copyfile(path, Path("public") / path.name)
for key in ("files", "launcher", "tasks", "quick"):
    if not de.get(key + "Alt"):
        raise SystemExit("Missing image description")
html = Path("index.html").read_text()
html = re.sub(r'(data-text="(\w+)">)[^<]*', lambda m: m[1] + escape(de[m[2]]), html)
html = re.sub(r'data-label="(\w+)"', lambda m: m[0] + ' aria-label="' + escape(de[m[1]]) + '"', html)
html = html.replace('content=""', 'content="' + escape(de["description"]) + '"')
html = html.replace('src="images/files.png" alt=""', 'src="images/files.png" alt="' + escape(de["filesAlt"]) + '"')
# Invalidate cached styles, scripts and screenshots together with their markup.
for asset in ["site.js", "style.css", *[f"images/{key}.png" for key in ("files", "launcher", "tasks", "quick")]]:
    digest = sha256(Path(asset).read_bytes()).hexdigest()[:12]
    html = html.replace(f'"{asset}"', f'"{asset}?v={digest}"')
Path("public/index.html").write_text(html)
