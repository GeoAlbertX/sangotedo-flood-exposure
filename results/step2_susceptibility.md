# Step 2: Flood susceptibility (Random Forest)

Script: [`gee/02_susceptibility.js`](../gee/02_susceptibility.js) · Run on 30 Nov 2026 in Google Earth Engine

## Method

- **Labels:** flooded = pixels Sentinel-1 saw flooded in 2 or more of 7 events (step 1); dry = never flooded and more than 100 m from any flooded pixel. Pixels flooded only once were left out as uncertain.
- **Predictors (30 m):** elevation (Copernicus DEM GLO-30), slope, height above nearest drainage (MERIT Hydro), log upstream area (MERIT Hydro), distance to water (JRC Global Surface Water, occurrence > 50 %), distance to drainage channels (MERIT upstream area > 0.5 km²). Land cover was deliberately not used, so the model cannot learn that built-up areas "never flood" from radar blind spots.
- **Model:** Random Forest, 300 trees.
- **Samples:** 487 flooded and 1,500 dry points (stratified, 30 m).
- **Validation:** 5-fold spatial cross-validation with ~1 km blocks, so test points come from areas the model was not trained on.

## Results

| Fold | Accuracy | Kappa |
|---|---|---|
| 1 | 0.94 | 0.46 |
| 2 | 0.86 | 0.57 |
| 3 | 0.74 | 0.31 |
| 4 | 0.74 | 0.47 |
| 5 | 0.96 | 0.41 |
| **Mean** | **0.85** | **0.44** |

Variable importance (Gini): log upstream area 1015 · distance to water 985 · elevation 863 · slope 786 · height above drainage 688 · distance to drainage 595.

| Susceptibility class (probability) | Area (km²) | Share of box |
|---|---|---|
| High (≥ 0.66) | 2.18 | 3.9 % |
| Medium (0.33–0.66) | 5.14 | 9.2 % |
| Low (< 0.33) | 48.36 | 86.9 % |

About 7.3 km² (13 %) of the study box has medium or high flood susceptibility, about five times the area the radar saw flooded.

## Limitations

- Accuracy is helped by the larger number of dry samples; kappa (0.44, moderate) is the fairer measure.
- Labels come from radar, which misses water between buildings, so some truly flood-prone built-up places are labelled dry; using terrain-only predictors limits, but does not remove, this bias.
- Class thresholds (0.33, 0.66) are a convention, not calibrated probabilities.
- MERIT Hydro is 90 m and the DEM is 30 m; small drains and culverts are not represented.
