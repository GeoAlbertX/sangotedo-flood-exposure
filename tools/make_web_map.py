"""Interactive web map (Folium / Leaflet) of the Sangotedo-Ogombo flood exposure study.

Writes docs/index.html, a single page that GitHub Pages can serve from the /docs folder.

Layers
  - Flood susceptibility, medium and high classes (from data/gee/sangotedo_susceptibility.tif)
  - Radar-observed flooding, 2017-2024 (from data/gee/sangotedo_flood_count.tif), off by default
  - Roads in medium/high susceptibility, plus main roads for context (data/osm/roads.json)
  - Schools and health facilities (data/osm/facilities.json)
  - Exposed buildings, only if a GEE export is found in data/gee/ (see BUILDING_FILES below)

Usage: python tools/make_web_map.py
"""
import json
from pathlib import Path

import folium
import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import shapely
from branca.element import Element
from rasterio.features import shapes
from rasterio.mask import mask as rio_mask
from shapely.geometry import LineString, Point, box, shape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "index.html"
AOI = box(3.585, 6.445, 3.655, 6.510)          # study box (lon/lat)
METRIC = "EPSG:32631"                           # UTM 31N, for lengths and areas
SIMPLIFY_DEG = 0.00012                          # ~13 m; rasters are 30 m, so shapes barely change
PRECISION = 1e-5                                # ~1 m coordinate rounding keeps the HTML small

CLASS = {1: ("Medium", "#fd8d3c", "probability 0.33-0.66"),
         2: ("High", "#bd0026", "probability 0.66 or more")}
ROAD_COLOUR = {1: "#c51b8a", 2: "#49006a"}     # purple tones stand out on the orange/red shading

# Optional building export from gee/03_exposure.js (Export.table.toDrive -> download to data/gee/).
BUILDING_FILES = ["sangotedo_buildings_exposure.geojson", "sangotedo_buildings_exposure.csv"]


def tidy(gdf):
    """Simplify and round geometry so the web page stays light."""
    gdf = gdf.copy()
    gdf["geometry"] = shapely.set_precision(gdf.geometry.simplify(SIMPLIFY_DEG), PRECISION)
    return gdf[~gdf.geometry.is_empty]


# ---------------------------------------------------------------- susceptibility polygons
with rasterio.open(ROOT / "data/gee/sangotedo_susceptibility.tif") as r:
    cls = np.round(r.read(2)).astype("int16")
    tr, crs = r.transform, r.crs
polys = [(shape(g), int(v)) for g, v in shapes(cls, mask=cls >= 1, transform=tr)]
susc_raw = gpd.GeoDataFrame({"cls": [v for _, v in polys]}, geometry=[g for g, _ in polys], crs=crs).to_crs(4326)
susc = susc_raw.dissolve(by="cls").reset_index()
susc["geometry"] = susc.geometry.intersection(AOI)
susc["area_km2"] = susc.to_crs(METRIC).area / 1e6
susc["Risk class"] = susc["cls"].map(lambda c: CLASS[c][0])
susc["Meaning"] = susc["cls"].map(lambda c: CLASS[c][2])
susc["Area (km²)"] = susc["area_km2"].round(2)
susc = tidy(susc)

# ---------------------------------------------------------------- radar flooding
with rasterio.open(ROOT / "data/gee/sangotedo_flood_count.tif") as r:
    cnt = np.round(r.read(1)).astype("int16")
    cnt_tr, cnt_crs = r.transform, r.crs
cnt = np.clip(cnt, 0, 2)                        # 1 = once, 2 = twice or more
fpolys = [(shape(g), int(v)) for g, v in shapes(cnt, mask=cnt >= 1, transform=cnt_tr)]
flood = gpd.GeoDataFrame({"n": [v for _, v in fpolys]}, geometry=[g for g, _ in fpolys], crs=cnt_crs)
flood = flood.to_crs(4326).dissolve(by="n").reset_index()
flood["Radar saw flooding"] = flood["n"].map({1: "in 1 of 7 events", 2: "in 2 or more of 7 events"})
flood = tidy(flood)

# ---------------------------------------------------------------- roads
osm = json.loads((ROOT / "data/osm/roads.json").read_text(encoding="utf-8"))["elements"]
rows = []
for el in osm:
    if el.get("type") != "way" or "geometry" not in el:
        continue
    t = el.get("tags", {})
    rows.append({"name": t.get("name", "(unnamed)"), "highway": t.get("highway", ""),
                 "geometry": LineString([(p["lon"], p["lat"]) for p in el["geometry"]])})
roads = gpd.GeoDataFrame(rows, crs=4326).clip(AOI)
roads = roads[roads.geom_type.isin(["LineString", "MultiLineString"])]

# Main roads (trunk, primary, secondary) as a light context layer
main = roads[roads["highway"].str.startswith(("trunk", "primary", "secondary"))].copy()
main = tidy(main[["name", "highway", "geometry"]])

# Road pieces inside medium/high polygons (unsimplified polygons are used for the cut)
cut = gpd.overlay(roads, susc_raw, how="intersection", keep_geom_type=True)
cut = cut.dissolve(by=["name", "highway", "cls"]).reset_index()
cut["len_m"] = cut.to_crs(METRIC).length
cut["Road"] = cut["name"]
cut["Type"] = cut["highway"]
cut["Risk class"] = cut["cls"].map(lambda c: CLASS[c][0])
cut["Length in this class (m)"] = cut["len_m"].round(0).astype(int)
cut = tidy(cut)
road_km = cut["len_m"].sum() / 1000

# ---------------------------------------------------------------- facilities
fac = json.loads((ROOT / "data/osm/facilities.json").read_text(encoding="utf-8"))["elements"]
frows = []
for e in fac:
    c = e.get("center", e)
    t = e.get("tags", {})
    kind = t.get("amenity") or t.get("healthcare") or "facility"
    frows.append({"Name": t.get("name", "(no name in OSM)"), "Kind": kind,
                  "health": kind in ("hospital", "clinic", "doctors", "health_post", "pharmacy")
                  or "healthcare" in t,
                  "geometry": Point(c["lon"], c["lat"])})
fac = gpd.GeoDataFrame(frows, crs=4326)
fac = fac[fac.within(AOI)]
# Same rule as step 3b: highest susceptibility within 50 m of the facility
with rasterio.open(ROOT / "data/gee/sangotedo_susceptibility.tif") as r:
    rings = fac.to_crs(METRIC).buffer(50).to_crs(r.crs)
    vals = []
    for ring in rings:
        arr, _ = rio_mask(r, [ring], crop=True, all_touched=True, filled=False, indexes=[1, 2])
        vals.append((float(arr[0].max()), float(arr[1].max())))
fac["prob"] = [v[0] for v in vals]
fac["cls"] = [int(round(v[1])) for v in vals]
fac["Risk class"] = fac["cls"].map({0: "Low", 1: "Medium", 2: "High"}).fillna("No data")
fac["Susceptibility"] = fac["prob"].round(2)

# ---------------------------------------------------------------- buildings (optional)
bld = None
for fname in BUILDING_FILES:
    p = ROOT / "data/gee" / fname
    if not p.exists():
        continue
    if p.suffix == ".csv":                       # GEE CSV exports keep geometry in a '.geo' column
        df = pd.read_csv(p)
        geom = [shape(json.loads(g)) for g in df[".geo"]]
        bld = gpd.GeoDataFrame(df.drop(columns=[".geo"]), geometry=geom, crs=4326)
    else:
        bld = gpd.read_file(p).to_crs(4326)
    bld = bld[bld["class"].round() >= 1].copy()
    bld["cls"] = bld["class"].round().astype(int)
    bld["geometry"] = shapely.set_precision(bld.geometry.centroid, PRECISION)
    break

# ---------------------------------------------------------------- map
m = folium.Map(location=[6.4775, 3.62], zoom_start=14, tiles=None, control_scale=True)
folium.TileLayer("OpenStreetMap", name="Street map (OpenStreetMap)").add_to(m)
folium.TileLayer(
    tiles="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr="Imagery © Esri, Maxar, Earthstar Geographics", name="Satellite imagery").add_to(m)

folium.GeoJson(
    susc[["Risk class", "Meaning", "Area (km²)", "cls", "geometry"]],
    name="Flood susceptibility (medium / high)",
    style_function=lambda f: {"fillColor": CLASS[f["properties"]["cls"]][1], "color": CLASS[f["properties"]["cls"]][1],
                              "weight": 0.5, "fillOpacity": 0.55},
    popup=folium.GeoJsonPopup(fields=["Risk class", "Meaning", "Area (km²)"]),
).add_to(m)

folium.GeoJson(
    flood[["Radar saw flooding", "n", "geometry"]],
    name="Radar-observed flooding 2017–2024",
    show=False,
    style_function=lambda f: {"fillColor": "#2171b5" if f["properties"]["n"] == 1 else "#08306b",
                              "color": "#08306b", "weight": 0.3, "fillOpacity": 0.6},
    popup=folium.GeoJsonPopup(fields=["Radar saw flooding"]),
).add_to(m)

folium.GeoJson(
    main[["name", "highway", "geometry"]],
    name="Main roads (context)",
    style_function=lambda f: {"color": "#555555", "weight": 2.5, "opacity": 0.6},
    tooltip=folium.GeoJsonTooltip(fields=["name"], labels=False),
).add_to(m)

folium.GeoJson(
    cut[["Road", "Type", "Risk class", "Length in this class (m)", "cls", "geometry"]],
    name=f"Roads in medium / high susceptibility ({road_km:.1f} km)",
    style_function=lambda f: {"color": ROAD_COLOUR[f["properties"]["cls"]], "weight": 4, "opacity": 0.95},
    highlight_function=lambda f: {"weight": 7},
    popup=folium.GeoJsonPopup(fields=["Road", "Type", "Risk class", "Length in this class (m)"]),
).add_to(m)

if bld is not None and len(bld):
    g = folium.FeatureGroup(name=f"Buildings in medium / high susceptibility ({len(bld):,})")
    for _, b in bld.iterrows():
        folium.CircleMarker([b.geometry.y, b.geometry.x], radius=2.5, weight=0, fill=True,
                            fill_color=CLASS[b["cls"]][1], fill_opacity=0.9,
                            popup=f"Building · risk class: {CLASS[b['cls']][0]}").add_to(g)
    g.add_to(m)

fg = folium.FeatureGroup(name="Schools and health facilities (OSM)")
for _, f in fac.iterrows():
    icon = "plus" if f["health"] else "graduation-cap"
    colour = {"High": "darkred", "Medium": "orange"}.get(f["Risk class"], "cadetblue")
    html = (f"<b>{f['Name']}</b><br>{f['Kind'].replace('_', ' ').title()}<br>"
            f"Risk class: <b>{f['Risk class']}</b><br>Susceptibility (max within 50 m): {f['Susceptibility']}")
    folium.Marker([f.geometry.y, f.geometry.x], popup=folium.Popup(html, max_width=250),
                  tooltip=f["Name"], icon=folium.Icon(color=colour, icon=icon, prefix="fa")).add_to(fg)
fg.add_to(m)

folium.LayerControl(collapsed=False).add_to(m)
m.fit_bounds([[AOI.bounds[1], AOI.bounds[0]], [AOI.bounds[3], AOI.bounds[2]]])

# ---------------------------------------------------------------- title and legend
bld_line = (f"{len(bld):,} buildings · " if bld is not None
            else "≈ 1,920 buildings · ")
title = f"""
<div style="position:fixed;top:10px;left:55px;z-index:9999;background:white;padding:8px 14px;
            border-radius:6px;box-shadow:0 1px 5px rgba(0,0,0,.4);font-family:Arial,sans-serif;max-width:430px">
  <div style="font-size:16px;font-weight:bold">Flood exposure: Sangotedo–Ogombo, Lagos</div>
  <div style="font-size:12px;color:#444">Medium/high flood susceptibility: {bld_line}≈ 4,000 people ·
       ≈ 20 km of road · 3 of 16 mapped facilities.
       <a href="https://github.com/GeoAlbertX/sangotedo-flood-exposure" target="_blank">Method &amp; code</a> ·
       <a href="https://doi.org/10.5281/zenodo.24678674" target="_blank">DOI</a></div>
</div>"""
legend = """
<div style="position:fixed;bottom:30px;left:10px;z-index:9999;background:white;padding:8px 12px;
            border-radius:6px;box-shadow:0 1px 5px rgba(0,0,0,.4);font:12px Arial,sans-serif;line-height:20px">
  <b>Flood susceptibility</b><br>
  <span style="display:inline-block;width:14px;height:14px;background:#bd0026;vertical-align:middle"></span> High (≥ 0.66)<br>
  <span style="display:inline-block;width:14px;height:14px;background:#fd8d3c;vertical-align:middle"></span> Medium (0.33–0.66)<br>
  <span style="display:inline-block;width:14px;height:4px;background:#49006a;vertical-align:middle"></span> Road in high &nbsp;
  <span style="display:inline-block;width:14px;height:4px;background:#c51b8a;vertical-align:middle"></span> Road in medium<br>
  <span style="display:inline-block;width:14px;height:14px;background:#08306b;vertical-align:middle"></span> Radar-seen flooding (layer off at start)<br>
  <b>Schools / clinics:</b> <span style="color:#f69730">&#9679;</span> medium &nbsp;<span style="color:#436978">&#9679;</span> low<br>
  <span style="color:#777">Low susceptibility not shaded.<br>Click a shape for details.</span><br>
  <span style="color:#777;font-size:10px">Asikpo A. Albert (2026) · Random Forest on Sentinel-1<br>
  floods · OSM data © OpenStreetMap contributors</span>
</div>"""
m.get_root().html.add_child(Element(title))
m.get_root().html.add_child(Element(legend))
m.get_root().header.add_child(Element("<title>Flood exposure: Sangotedo–Ogombo, Lagos</title>"))

OUT.parent.mkdir(exist_ok=True)
m.save(OUT)
print(f"Susceptibility area: " + ", ".join(f"{r['Risk class']} {r['area_km2']:.2f} km²" for _, r in susc.iterrows()))
print(f"Exposed road length: {road_km:.1f} km ({len(cut)} pieces)")
print(f"Facilities: {len(fac)}, in medium/high: {(fac['cls'] >= 1).sum()}")
print("Buildings layer:", f"{len(bld):,} points" if bld is not None else "not added (no export found in data/gee/)")
print(f"Saved {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")
