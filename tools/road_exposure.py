"""Length of OpenStreetMap roads in each flood-susceptibility class.

Reads data/osm/roads.json (Overpass, main + residential roads) and
data/gee/sangotedo_susceptibility.tif (step 2), clips roads to the study box,
samples the susceptibility class every ~5 m along each road and sums lengths.

Usage: python tools/road_exposure.py
"""
import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np
import rasterio
from shapely.geometry import LineString, box

ROOT = Path(__file__).resolve().parents[1]
AOI = box(3.585, 6.445, 3.655, 6.510)
KX = 111.32 * math.cos(math.radians(6.48))   # km per degree longitude
KY = 110.57                                    # km per degree latitude
STEP_KM = 0.005

roads = json.loads((ROOT / "data/osm/roads.json").read_text(encoding="utf-8"))
with rasterio.open(ROOT / "data/gee/sangotedo_susceptibility.tif") as r:
    cls = r.read(2)
    tr = r.transform

GROUP = {"trunk": "major", "trunk_link": "major", "primary": "major", "primary_link": "major",
         "secondary": "major", "secondary_link": "major", "tertiary": "collector",
         "tertiary_link": "collector", "unclassified": "local", "residential": "local",
         "living_street": "local", "road": "local"}
NAMES = {0: "low", 1: "medium", 2: "high"}

length = defaultdict(float)          # (group, class) -> km
named = defaultdict(float)           # road name in medium/high -> km
for el in roads["elements"]:
    if el.get("type") != "way" or "geometry" not in el:
        continue
    line = LineString([(p["lon"], p["lat"]) for p in el["geometry"]]).intersection(AOI)
    if line.is_empty:
        continue
    parts = getattr(line, "geoms", [line])
    group = GROUP.get(el["tags"].get("highway"), "local")
    for part in parts:
        if part.geom_type != "LineString":
            continue
        coords = np.array(part.coords)
        for (x0, y0), (x1, y1) in zip(coords[:-1], coords[1:]):
            seg_km = math.hypot((x1 - x0) * KX, (y1 - y0) * KY)
            n = max(1, int(seg_km / STEP_KM))
            for i in range(n):
                t = (i + 0.5) / n
                x, y = x0 + t * (x1 - x0), y0 + t * (y1 - y0)
                col, row = ~tr * (x, y)
                row, col = int(row), int(col)
                if 0 <= row < cls.shape[0] and 0 <= col < cls.shape[1]:
                    c = int(round(cls[row, col]))
                    length[(group, c)] += seg_km / n
                    if c >= 1:
                        named[el["tags"].get("name", "(unnamed)")] += seg_km / n

total = sum(length.values())
print(f"Road length inside study box: {total:.1f} km")
print(f"{'group':<10}{'low':>9}{'medium':>9}{'high':>9}")
for g in ("major", "collector", "local"):
    print(f"{g:<10}" + "".join(f"{length[(g, c)]:9.1f}" for c in (0, 1, 2)))
for c in (0, 1, 2):
    km = sum(v for (g, cc), v in length.items() if cc == c)
    print(f"{NAMES[c]:<8}{km:7.1f} km ({100 * km / total:.1f} %)")
print("Longest named roads in medium/high susceptibility:")
for name, km in sorted(named.items(), key=lambda kv: -kv[1])[:8]:
    print(f"  {name}: {km:.2f} km")
