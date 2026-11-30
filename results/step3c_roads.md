# Step 3c: Roads

Script: [`tools/road_exposure.py`](../tools/road_exposure.py) · Data: OpenStreetMap roads (motorway to residential, no footpaths or service roads), Overpass API, 30 Nov 2026 ([`data/osm/roads.json`](../data/osm/roads.json); © OpenStreetMap contributors, ODbL)

Roads were clipped to the study box and the susceptibility class was sampled every ~5 m.

| Road type | Low (km) | Medium (km) | High (km) |
|---|---|---|---|
| Major (trunk, primary, secondary) | 26.6 | 0.5 | 0.0 |
| Collector (tertiary) | 25.6 | 0.8 | 0.0 |
| Local (residential, unclassified) | 393.0 | 17.2 | 1.3 |
| **Total** | **445.2 (95.8 %)** | **18.5 (4.0 %)** | **1.3 (0.3 %)** |

Total road length inside the box: 464.9 km. About 19.8 km (4.3 %) is in medium or high susceptibility, almost all residential streets. Named roads with the most medium/high length include Muyiwa Joawo Street (0.57 km), Omolara Olusi Street (0.30 km), Chief Chuks Okokwu Street (0.27 km) and the Lekki–Epe Expressway (0.18 km); most exposed segments are unnamed in OpenStreetMap (14.6 km).
