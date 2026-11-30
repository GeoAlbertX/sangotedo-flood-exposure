# Step 3: Exposure (buildings and people)

Script: [`gee/03_exposure.js`](../gee/03_exposure.js) · Run on 30 Nov 2026 in Google Earth Engine

## Data

- **Buildings:** Google Open Buildings v3, footprints with confidence ≥ 0.70 (46,824 in the study box). Each building is assigned the susceptibility class at its centre.
- **Population:** JRC GHSL GHS-POP 2025 (100 m), spread evenly over each 100 m cell and counted at 30 m so it matches the susceptibility map. Total in the box ≈ 120,600.
- **Susceptibility:** step 2 (Random Forest), classes low < 0.33 ≤ medium < 0.66 ≤ high.

## Results

| Susceptibility | Buildings | People (2025, est.) |
|---|---|---|
| High | 174 | ≈ 330 |
| Medium | 1,743 | ≈ 3,690 |
| Low | 44,897 | ≈ 116,240 |
| No value (box edge) | 10 | — |
| **Medium + high** | **≈ 1,920 (4.1 %)** | **≈ 4,000 (3.3 %)** |

45 buildings stand on spots that Sentinel-1 saw flooded in at least one of the seven events.

## Limitations

- GHSL population is a modelled estimate at 100 m, not a census count, and is spread evenly within each cell.
- Open Buildings misses some buildings and may include false detections; the confidence filter reduces but does not remove this.
- Exposure depends on the susceptibility model's limitations (step 2), especially in dense built-up areas the radar labels could not see.
