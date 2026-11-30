"""Report maps for the Sangotedo–Ogombo flood exposure study.

Writes to results/figures/:
  fig1_flood_frequency.png   radar flood frequency (7 events) on Sentinel-2
  fig2_susceptibility.png    Random Forest flood susceptibility on Sentinel-2
  fig3_exposure.png          susceptibility classes, exposed roads and facilities

Usage: python tools/make_maps.py
"""
import json
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import rasterio
from matplotlib.colors import ListedColormap, LinearSegmentedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from shapely.geometry import LineString, box

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "results/figures"
OUT.mkdir(parents=True, exist_ok=True)
AOI = (3.585, 3.655, 6.445, 6.510)
CREDIT = ("Sentinel-1 & Sentinel-2: Copernicus/ESA · Roads & facilities: © OpenStreetMap contributors · "
          "Analysis: Albert Atta Asikpo (2026)")

with rasterio.open(ROOT / "data/gee/sangotedo_s2_background.tif") as r:
    rgb = np.moveaxis(r.read(), 0, -1)
    b = r.bounds
    rgb_ext = (b.left, b.right, b.bottom, b.top)
with rasterio.open(ROOT / "data/gee/sangotedo_susceptibility.tif") as r:
    susc, cls = r.read(1), r.read(2)
    b = r.bounds
    sus_ext = (b.left, b.right, b.bottom, b.top)
with rasterio.open(ROOT / "data/gee/sangotedo_flood_count.tif") as r:
    count = r.read(1)
    b = r.bounds
    cnt_ext = (b.left, b.right, b.bottom, b.top)

fac = json.loads((ROOT / "data/osm/facilities.json").read_text(encoding="utf-8"))["elements"]
roads = json.loads((ROOT / "data/osm/roads.json").read_text(encoding="utf-8"))["elements"]


def base(title):
    fig, ax = plt.subplots(figsize=(9, 8.6), dpi=200)
    ax.imshow(rgb, extent=rgb_ext, interpolation="bilinear")
    ax.set_xlim(AOI[0], AOI[1])
    ax.set_ylim(AOI[2], AOI[3])
    ax.set_aspect(1 / math.cos(math.radians(6.48)))
    ax.set_title(title, fontsize=13, fontweight="bold", loc="left")
    ax.tick_params(labelsize=7)
    ax.set_xlabel("Longitude (°E)", fontsize=8)
    ax.set_ylabel("Latitude (°N)", fontsize=8)
    # scale bar (1 km) and north arrow
    km = 1 / (111.32 * math.cos(math.radians(6.48)))
    x0, y0 = AOI[0] + 0.003, AOI[2] + 0.003
    ax.plot([x0, x0 + km], [y0, y0], color="white", lw=4, solid_capstyle="butt")
    ax.plot([x0, x0 + km], [y0, y0], color="black", lw=2, solid_capstyle="butt")
    ax.text(x0 + km / 2, y0 + 0.0012, "1 km", ha="center", fontsize=8, color="white",
            bbox=dict(facecolor="black", alpha=0.5, pad=1, edgecolor="none"))
    ax.annotate("N", xy=(AOI[1] - 0.004, AOI[3] - 0.003), xytext=(AOI[1] - 0.004, AOI[3] - 0.010),
                ha="center", fontsize=11, fontweight="bold", color="white",
                arrowprops=dict(arrowstyle="-|>", color="white", lw=2))
    fig.text(0.01, 0.01, CREDIT, fontsize=6, color="#444")
    return fig, ax


def facilities(ax, label_medium=False):
    for e in fac:
        c = e.get("center", e)
        t = e.get("tags", {})
        kind = t.get("amenity") or t.get("healthcare") or ""
        health = kind in ("hospital", "clinic", "doctors", "health_post", "pharmacy") or "healthcare" in t
        ax.plot(c["lon"], c["lat"], marker="P" if health else "^", ms=8,
                mfc="#ff2bd6" if health else "#00e5ff", mec="black", mew=0.8, zorder=5)
        if label_medium and t.get("name") in ("Greater Scholars International School", "Eti-Osa",
                                              "Sangotedo Primary Health Care Center"):
            ax.text(c["lon"] + 0.0012, c["lat"] + 0.0008, t["name"], fontsize=7, color="white", zorder=6,
                    bbox=dict(facecolor="black", alpha=0.6, pad=1.2, edgecolor="none"))


# ---------------------------------------------------------------- fig 1
fig, ax = base("Where Sentinel-1 radar saw flooding, 2017–2024 (7 heavy-rain events)")
cmap = ListedColormap(["#9ecae1", "#4292c6", "#08519c", "#08306b"])
show = np.ma.masked_where(count == 0, np.clip(count, 1, 4))
ax.imshow(show, extent=cnt_ext, cmap=cmap, vmin=0.5, vmax=4.5, interpolation="nearest")
ax.legend(handles=[Patch(color=c, label=l) for c, l in
                   zip(cmap.colors, ["1 event", "2 events", "3 events", "4+ events"])],
          loc="upper left", fontsize=8, title="Flooded in", title_fontsize=8, framealpha=0.9)
fig.savefig(OUT / "fig1_flood_frequency.png", bbox_inches="tight")
plt.close(fig)

# ---------------------------------------------------------------- fig 2
fig, ax = base("Flood susceptibility, Sangotedo–Ogombo (Random Forest)")
cm = LinearSegmentedColormap.from_list("s", ["#ffffcc", "#fd8d3c", "#bd0026"])
ax.imshow(np.ma.masked_where(susc < 0.15, susc), extent=sus_ext, cmap=cm, vmin=0, vmax=1,
          alpha=0.75, interpolation="bilinear")
sm = plt.cm.ScalarMappable(cmap=cm, norm=plt.Normalize(0, 1))
cb = fig.colorbar(sm, ax=ax, fraction=0.035, pad=0.02)
cb.set_label("Susceptibility (0 = low, 1 = high)", fontsize=8)
cb.ax.tick_params(labelsize=7)
facilities(ax)
ax.legend(handles=[Line2D([], [], marker="^", ls="", mfc="#00e5ff", mec="black", label="School (OSM)"),
                   Line2D([], [], marker="P", ls="", mfc="#ff2bd6", mec="black", label="Health facility (OSM)")],
          loc="upper left", fontsize=8, framealpha=0.9)
fig.savefig(OUT / "fig2_susceptibility.png", bbox_inches="tight")
plt.close(fig)

# ---------------------------------------------------------------- fig 3
fig, ax = base("Exposure: roads and facilities in medium/high flood susceptibility")
ccol = ListedColormap(["#00000000", "#fd8d3c", "#bd0026"])
ax.imshow(np.round(cls).astype(int), extent=sus_ext, cmap=ccol, vmin=-0.5, vmax=2.5,
          alpha=0.7, interpolation="nearest")
aoi = box(AOI[0], AOI[2], AOI[1], AOI[3])
for el in roads:
    if el.get("type") != "way" or "geometry" not in el:
        continue
    line = LineString([(p["lon"], p["lat"]) for p in el["geometry"]]).intersection(aoi)
    for part in getattr(line, "geoms", [line]):
        if part.geom_type == "LineString":
            x, y = part.xy
            major = el["tags"].get("highway", "").startswith(("trunk", "primary", "secondary"))
            ax.plot(x, y, color="white", lw=1.3 if major else 0.35, alpha=0.8, zorder=3)
facilities(ax, label_medium=True)
ax.legend(handles=[Patch(color="#fd8d3c", label="Medium susceptibility"),
                   Patch(color="#bd0026", label="High susceptibility"),
                   Line2D([], [], color="white", lw=1.3, label="Roads (OSM)"),
                   Line2D([], [], marker="^", ls="", mfc="#00e5ff", mec="black", label="School"),
                   Line2D([], [], marker="P", ls="", mfc="#ff2bd6", mec="black", label="Health facility")],
          loc="upper left", fontsize=8, framealpha=0.9, facecolor="#333", labelcolor="white")
fig.savefig(OUT / "fig3_exposure.png", bbox_inches="tight")
plt.close(fig)
print("saved", sorted(p.name for p in OUT.glob("*.png")))
