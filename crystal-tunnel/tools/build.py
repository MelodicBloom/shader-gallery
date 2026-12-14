#!/usr/bin/env python3
"""Generate or verify the standalone Crystal Tunnel page."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the generated page without rewriting it")
    args = parser.parse_args()

    template = (ROOT / "tools/index.template.html").read_text(encoding="utf-8")
    for name, source in (("SCENE", "buffer_a.glsl"), ("POST", "image.glsl")):
        marker = "/*__" + name + "__*/"
        shader = (ROOT / "shaders" / source).read_text(encoding="utf-8")
        if template.count(marker) != 1 or "</script" in shader.lower():
            parser.exit(1, f"Cannot inline {source} safely.\n")
        template = template.replace(marker, shader)

    output = ROOT / "index.html"
    rendered = template.encode("utf-8")
    if args.check:
        if not output.exists() or output.read_bytes() != rendered:
            parser.exit(1, "index.html is stale. Run python3 crystal-tunnel/tools/build.py.\n")
        print("index.html matches the template and shaders")
    else:
        output.write_bytes(rendered)
        print("wrote index.html")


if __name__ == "__main__":
    main()
