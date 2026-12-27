"""Validate the public translations, then pre-render the default text for offline readers."""
from html import escape
import json
from pathlib import Path
import re

de, en = (json.loads(Path(lang + ".json").read_text()) for lang in ("de", "en"))
if de.keys() != en.keys() or not all(isinstance(s, str) and s.strip() for s in [*de.values(), *en.values()]):
    raise SystemExit("Missing translation")
for key in ("files", "launcher", "tasks", "quick"):
    if not de.get(key + "Alt"):
        raise SystemExit("Missing image description")
html = Path("index.html").read_text()
html = re.sub(r'(data-text="(\w+)">)[^<]*', lambda m: m[1] + escape(de[m[2]]), html)
html = re.sub(r'data-label="(\w+)"', lambda m: m[0] + ' aria-label="' + escape(de[m[1]]) + '"', html)
html = html.replace('content=""', 'content="' + escape(de["description"]) + '"')
html = html.replace('src="images/files.png" alt=""', 'src="images/files.png" alt="' + escape(de["filesAlt"]) + '"')
Path("public/index.html").write_text(html)
