"""Generate responsive course covers (WebP + JPEG, 400w / 800w) from the
"Course Cover" component of the Figma design system (Lab 1).

The six Figma variants share one illustration (laptop + floating cards) and only
differ by background gradient, accent colour and the icon in the white tile, so
the SVG is assembled from a template here and rasterised with rsvg-convert.

Usage:  python3 scripts/make-covers.py      (needs rsvg-convert + Pillow)
"""
import json
import subprocess
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "images" / "courses"
STROKE = 'stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" stroke="{a}"'

TOPICS = {
    "programming": ("#ECEBFE", "#C4C1FA", "#6964F1", [
        "M233 40H251C253.485 40 255.5 42.0147 255.5 44.5V59.5C255.5 61.9853 253.485 64 251 64H233C230.515 64 228.5 61.9853 228.5 59.5V44.5C228.5 42.0147 230.515 40 233 40Z",
        "M236 49L239.75 52.75L236 56.5M243.5 56.5H248.75"]),
    "data": ("#E6EFFE", "#B5CFFB", "#4B95F5", [
        "M230 64H254M234.5 58V50.5M242 58V43M249.5 58V46"]),
    "design": ("#F1EAFE", "#D6C6FB", "#8B5CF6", [
        "M242 62.5L252.5 52L257 56.5L246.5 67L242 62.5Z",
        "M251 53.5L248.75 42.25L227 37L232.25 58.75L243.5 61L251 53.5Z",
        "M227 37L238.25 48.25",
        "M243.5 50.5C243.5 52.1569 242.157 53.5 240.5 53.5C238.843 53.5 237.5 52.1569 237.5 50.5C237.5 48.8431 238.843 47.5 240.5 47.5C242.157 47.5 243.5 48.8431 243.5 50.5Z"]),
    "web": ("#E3F1FE", "#B3DAF8", "#2F8BE0", [
        "M255.5 52C255.5 59.4558 249.456 65.5 242 65.5C234.544 65.5 228.5 59.4558 228.5 52C228.5 44.5442 234.544 38.5 242 38.5C249.456 38.5 255.5 44.5442 255.5 52Z",
        "M228.5 52H255.5",
        "M242 38.5C245.75 42.4 247.7 46.9 247.7 52C247.7 57.1 245.75 61.6 242 65.5C238.25 61.6 236.3 57.1 236.3 52C236.3 46.9 238.25 42.4 242 38.5Z"]),
    "game": ("#E9EAFE", "#BFC5F7", "#5458E8", [
        "M234.5 44.5H249.5C253.642 44.5 257 47.8579 257 52V53.5C257 57.6421 253.642 61 249.5 61H234.5C230.358 61 227 57.6421 227 53.5V52C227 47.8579 230.358 44.5 234.5 44.5Z",
        "M234.5 49.75V55.75M231.5 52.75H237.5",
        "M247.25 51.25H247.265M251 55H251.015"]),
    "security": ("#E3F2F7", "#B6DDE9", "#1D8FB0", [
        "M242 38.5L254 43V52C254 58.75 248.9 64.45 242 65.5C235.1 64.45 230 58.75 230 52V43L242 38.5Z",
        "M237.5 52L240.5 55L246.5 49"]),
}

# category slug (api/db.json -> t5_categories) -> cover topic
CATEGORY_TOPIC = {
    "web-development": "web",
    "data-science": "data",
    "devops-cloud": "programming",
    "ui-ux-design": "design",
    "cybersecurity": "security",
    "game-development": "game",
}

TEMPLATE = """<svg width="344" height="184" viewBox="0 0 344 184" fill="none" xmlns="http://www.w3.org/2000/svg">
<rect width="344" height="184" fill="url(#bg)"/>
<path d="M52 88C81.8 88 106 63.8 106 34C106 4.2 81.8-20 52-20C22.2-20-2 4.2-2 34C-2 63.8 22.2 88 52 88Z" fill="white" fill-opacity="0.4"/>
<path d="M306 238C344.7 238 376 206.7 376 168C376 129.3 344.7 98 306 98C267.3 98 236 129.3 236 168C236 206.7 267.3 238 306 238Z" fill="white" fill-opacity="0.3"/>
<path d="M231 40H113C108 40 104 44 104 49V121C104 126 108 130 113 130H231C236 130 240 126 240 121V49C240 44 236 40 231 40Z" fill="#1C1A4A"/>
<path d="M228 47H116C113.2 47 111 49.2 111 52V118C111 120.8 113.2 123 116 123H228C230.8 123 233 120.8 233 118V52C233 49.2 230.8 47 228 47Z" fill="#28266A"/>
<circle cx="121" cy="56" r="2.5" fill="#F87171"/>
<rect x="131" y="56" width="34" height="5" rx="2.5" fill="{a}"/>
<rect x="141" y="66" width="56" height="5" rx="2.5" fill="#A5B4FC"/>
<rect x="141" y="76" width="40" height="5" rx="2.5" fill="white" fill-opacity="0.55"/>
<rect x="151" y="86" width="50" height="5" rx="2.5" fill="{a}"/>
<rect x="141" y="96" width="28" height="5" rx="2.5" fill="#A5B4FC"/>
<rect x="131" y="106" width="46" height="5" rx="2.5" fill="white" fill-opacity="0.55"/>
<path d="M90 132H254L245 145H99L90 132Z" fill="white" fill-opacity="0.9"/>
<rect x="84" y="129" width="176" height="7" rx="3.5" fill="white"/>
<rect x="210" y="20" width="64" height="64" rx="18" fill="white"/>
{icon}
<rect x="58" y="98" width="70" height="28" rx="14" fill="white"/>
<circle cx="74" cy="112" r="6" fill="{a}"/>
<rect x="86" y="109" width="30" height="6" rx="3" fill="{a}" fill-opacity="0.35"/>
<defs><linearGradient id="bg" x1="0" y1="0" x2="153.05" y2="286.136" gradientUnits="userSpaceOnUse">
<stop stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs>
</svg>"""


def build_svg(topic: str) -> str:
    c1, c2, accent, paths = TOPICS[topic]
    icon = "\n".join(f'<path d="{d}" {STROKE.format(a=accent)}/>' for d in paths)
    return TEMPLATE.replace("{icon}", icon).replace("{a}", accent).replace("{c1}", c1).replace("{c2}", c2)


def rasterize(svg: str, width: int) -> Image.Image:
    with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False) as tmp:
        tmp.write(svg)
    png = subprocess.run(["rsvg-convert", "-w", str(width), tmp.name], check=True, capture_output=True).stdout
    Path(tmp.name).unlink()
    return Image.open(BytesIO(png)).convert("RGB")


def main() -> None:
    db = json.loads((ROOT / "api" / "db.json").read_text(encoding="utf8"))
    categories = {c["id"]: c["slug"] for c in db["t5_categories"]}
    OUT.mkdir(parents=True, exist_ok=True)
    for course in db["t5_courses"]:
        svg = build_svg(CATEGORY_TOPIC[categories[course["categoryId"]]])
        for width in (400, 800):
            img = rasterize(svg, width)
            img.save(OUT / f"{course['slug']}-{width}.webp", "WEBP", quality=82)
            img.save(OUT / f"{course['slug']}-{width}.jpg", "JPEG", quality=85, optimize=True)
        print(f"✓ {course['slug']}")


if __name__ == "__main__":
    main()
