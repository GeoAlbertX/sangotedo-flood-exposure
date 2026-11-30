# Step 1: Flood extent from Sentinel-1 radar

Script: [`gee/01_flood_extent.js`](../gee/01_flood_extent.js) · Run on 30 Nov 2026 in Google Earth Engine

## Method

- Heavy-rain days since 2017 were taken from the CHIRPS daily rainfall record for Lagos (climate-flood-research repository).
- For each, the Sentinel-1 (VV) image taken 0–3 days later was compared with a dry-season reference (same satellite track, November–March of the two previous years, 23–26 images).
- A pixel counts as flooded when it is darker than −15 dB and at least 3 dB darker than the reference, outside permanent water (JRC Global Surface Water occurrence > 80 %) and on slopes under 5°.
- Speckle was reduced with a 30 m median filter.

## Flooded area per event (study box, 56 km²)

| Radar image | Rain event (CHIRPS) | Flooded km² |
|---|---|---|
| 2024-10-31 | 2024-10-28 (82 mm) | 0.40 |
| 2021-09-05 | 2021-09-02 (88 mm) | 0.39 |
| 2023-06-08 | 2023-06-06 (73 mm) | 0.36 |
| 2018-09-09 | 2018-09-08 (70 mm) | 0.25 (only 2 reference images; left out of the frequency map) |
| 2019-09-21 | 2019-09-19 (78 mm) | 0.24 |
| 2017-06-15 | 2017-06-12 (80 mm) | 0.23 |
| 2024-10-19 | 2024-10-17 (68 mm) | 0.20 |
| 2023-06-15 | 2023-06-15 (118 mm) | 0.06 (image taken early on the day of the rain) |

## Flood frequency (7 events)

| Flooded in | Area (km²) |
|---|---|
| 1 event | 1.036 |
| 2 events | 0.329 |
| 3 events | 0.058 |
| 4 events | 0.010 |
| 5 events | 0.006 |
| 6 events | < 0.001 |
| At least once | ≈ 1.44 |
| Two or more times | ≈ 0.40 |

## Limitations

- Radar misses water between buildings (walls reflect the signal back), so flooding in dense built-up areas is under-counted. These figures are a minimum.
- Lagos flash floods often drain within hours; an image taken 1–3 days after the rain sees only the water that stayed.
- The rain dates come from a single CHIRPS grid point for central Lagos, not from Sangotedo itself.
- No ground validation yet.

Step 2 (flood susceptibility with Random Forest) uses the repeatedly flooded pixels as training data and covers the built-up areas the radar cannot see.
