# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1", "uharfbuzz==0.57.0"]
# ///
"""Cache the original font's glyph choices for literal lines of article code."""

import json
import sys
from io import BytesIO
from pathlib import Path

import uharfbuzz as hb
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.ttLib import TTFont

SOURCE = Path("app/fonts/geist-mono-highlight/GeistMonoHighlight.woff2")


def shaper(font):
    data = BytesIO()
    font.flavor = None
    font.save(data)
    face = hb.Font(hb.Face(data.getvalue()))
    face.set_variations({"THME": 1, "DPTH": 100})
    return face


def shape(face, line):
    buf = hb.Buffer()
    buf.add_str(line)
    buf.guess_segment_properties()
    hb.shape(face, buf)
    return [
        (g.codepoint, g.cluster, p.position)
        for g, p in zip(buf.glyph_infos, buf.glyph_positions)
    ]


def build(lines, output):
    font = TTFont(SOURCE, recalcTimestamp=False)
    original = shaper(font)
    cmap = font.getBestCmap()
    expected, lookups, rules = {}, {}, []

    # Longest first: a shorter snippet may be a prefix of a complete line.
    # Leave complex scripts and tab expansion to the original lexer.
    for line in sorted(lines, key=lambda s: (-len(s), s)):
        if not line.isascii() or not line.isprintable():
            continue
        glyphs = shape(original, line)
        if [cluster for _, cluster, _ in glyphs] != list(range(len(line))):
            continue
        context = []
        for char, (gid, _, _) in zip(line, glyphs):
            src, dst = cmap[ord(char)], font.getGlyphName(gid)
            token = src + "'"
            if src != dst:
                name = f"g{gid}"
                lookups[name] = f"lookup {name} {{ sub {src} by {dst}; }} {name};"
                token += f" lookup {name}"
            context.append(token)
        # HarfBuzz matches at most 64 input glyphs per context. Shape the
        # entire line first so a boundary never resets a string or comment.
        for start in range(0, len(context), 64):
            rules.append("sub " + " ".join(context[start : start + 64]) + ";")
        expected[line] = glyphs

    if not expected:
        return []
    # Keep every outline, colour layer, axis, metric and positioning table.
    # Only replace the costly lexer with the precomputed substitutions.
    features = [*lookups.values(), "feature rlig {", *rules, "} rlig;"]
    addOpenTypeFeaturesFromString(font, "\n".join(features), tables=["GSUB"])
    font.flavor = "woff2"
    font.save(output)
    # Overlapping rules can conflict. Verify the shipped file, including
    # advances and offsets, and never cache an ambiguous result.
    cached = shaper(TTFont(output))
    return [line for line in expected if shape(cached, line) == expected[line]]


if __name__ == "__main__":
    json.dump(build(json.load(sys.stdin), sys.argv[1]), sys.stdout)
