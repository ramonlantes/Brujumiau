"""Build both offline laboratories from local artwork and source."""
from base64 import b64encode
from pathlib import Path
import json
import re
from mimetypes import guess_type

root = Path(__file__).resolve().parents[1]

def build(directory, source, tag, output):
    html = (directory / "index.html").read_text()
    css = (directory / "style.css").read_text()
    images = {
        file.stem: "data:" + guess_type(file.name)[0] + ";base64," + b64encode(file.read_bytes()).decode()
        for file in sorted((directory / "assets").glob("*.webp")) +
        sorted((directory / "assets" / "character" / "extracted").glob("*.png"))
    }
    script = "const EMBEDDED=" + json.dumps(images, separators=(",", ":")) + ";\n" + source
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
    html = html.replace(tag, '<script>\n' + script.replace('</script', '<\\/script') + '\n</script>')
    output.write_text(html)

def bundle(file, namespace):
    source = (root / "src" / (file + ".mjs")).read_text()
    exports = re.findall(r"^export (?:class|function|const) (\w+)", source, re.M)
    source = re.sub(
        r"^import \{ (.*?) \} from './(.*?)\.mjs';",
        lambda match: "const {" + match[1] + "} = modules[" + json.dumps(match[2]) + "];",
        source, flags=re.M
    )
    source = re.sub(r"^export ", "", source, flags=re.M)
    return f"modules[{json.dumps(namespace)}] = (() => {{\n{source}\nreturn {{{', '.join(exports)}}};\n}})();"

source = "'use strict';\nconst modules = {};\n" + "\n".join(
    bundle(file, file) for file in ("locomocion", "rig", "secuencias", "lab")
)
build(root, "{\n" + source + "\n}", '<script type="module" src="src/lab.mjs"></script>',
      root / "Brujumiau-v05.html")
original = root / "v03"
build(original, (original / "lab.js").read_text(), '<script src="lab.js"></script>',
      root / "Brujumiau-v03.html")
