"""Build both offline laboratories from local artwork and source."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json
import re
from mimetypes import guess_type

root = Path(__file__).resolve().parents[1]

def build(directory, source, tag, output, entry="index.html", style="style.css", include=None):
    html = (directory / entry).read_text()
    css = (directory / style).read_text()
    if entry == "mascota.html":
        html = re.sub(r'^  <link rel="(?:icon|manifest|apple-touch-icon)"[^>]+>\n',
                      '', html, flags=re.M)
        html = html.replace('<title>Brujumiau</title>', '<link rel="icon" href="data:,"><title>Brujumiau</title>')
    images = {
        file.stem: "data:" + guess_type(file.name)[0] + ";base64," + b64encode(file.read_bytes()).decode()
        for file in sorted((directory / "assets").glob("*.webp")) +
        sorted((directory / "assets" / "character" / "extracted").glob("*.png"))
        if include is None or file.stem in include
    }
    script = "const EMBEDDED=" + json.dumps(images, separators=(",", ":")) + ";\n" + source
    html = html.replace(f'<link rel="stylesheet" href="{style}">', '<style>' + css + '</style>')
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

game = "'use strict';\nconst modules = {};\n" + "\n".join(
    bundle(file, file) for file in ("locomocion", "rig", "secuencias", "mascota-estado", "mascota-preferencias", "mascota-audio", "mascota-preguntas", "mascota")
)
build(root, "{\n" + game + "\n}", '<script type="module" src="src/mascota.mjs"></script>',
      root / "Brujumiau-mascota.html", entry="mascota.html", style="mascota.css",
      include={"sleep", "pose-stand-side", "pose-stand-quarter", "pose-stand-front",
               *(f"feed-{i}" for i in range(6))})

worker = root / "mascota-sw.js"
worker_source = worker.read_text()
version_line = r"const CACHE_VERSION = '[^']+';"
stable_source = re.sub(version_line, "const CACHE_VERSION = 'pending';", worker_source)
files = re.search(r"const files = \[(.*?)\];", worker_source, re.S).group(1)
fingerprint = sha256(stable_source.encode())
for file in re.findall(r"'([^']+)'", files):
    fingerprint.update((root / file).read_bytes())
worker.write_text(re.sub(version_line, f"const CACHE_VERSION = '{fingerprint.hexdigest()[:16]}';", worker_source))
