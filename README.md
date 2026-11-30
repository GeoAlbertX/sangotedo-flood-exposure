# Flood exposure screening: Sangotedo–Ogombo, Lagos

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24678674.svg)](https://doi.org/10.5281/zenodo.24678674)

Albert Atta Asikpo · Phase 1 (desk analysis), November 2026 · Google Earth Engine, Sentinel-1, Random Forest, Python

## Question

Sangotedo and Ogombo, on the Lekki–Ajah corridor, are among the fastest-growing parts of Lagos, and much of the new building sits on former wetland. Where does this area flood, how susceptible is the rest of it, and how many buildings, people, roads, schools and clinics are exposed?

## Main findings

- **Rapid change:** in the 56 km² study box, built-up land rose from 18.8 to 30.4 km² between 2014 and 2025, and about 3.7 km² of wetland became buildings or sand fill (from my [Lagos land-cover maps](https://github.com/GeoAlbertX/lagos-wetland-reclamation), DOI [10.5281/zenodo.24658033](https://doi.org/10.5281/zenodo.24658033)).
- **Radar flooding:** after seven heavy-rain events (2017–2024), Sentinel-1 saw about 1.4 km² flooded at least once and about 0.4 km² flooded repeatedly. This is a minimum, because radar misses water between buildings.
- **Susceptibility:** a Random Forest trained on the repeatedly flooded spots (terrain and drainage predictors; spatial cross-validation accuracy 0.85, kappa 0.44) puts **7.3 km² (13 %)** in medium or high flood susceptibility, mainly along the Omu Creek valley and the low ground draining into it.
- **Exposure (medium + high):** about **1,920 buildings**, **4,000 people**, **20 km of road** (mostly residential streets, including about 180 m of the Lekki–Epe Expressway) and **3 of 16 mapped schools and health facilities** (two schools and Eti-Osa hospital; Sangotedo Primary Health Care Center is just below the threshold).
- **Data gap:** OpenStreetMap lists only 17 schools and health facilities for about 120,000 people, so facility exposure is certainly under-counted.

![Flood susceptibility](results/figures/fig2_susceptibility.png)

## Steps and details

| Step | What | Script | Results |
|---|---|---|---|
| 1 | Flood extent and frequency from Sentinel-1 after heavy-rain days (CHIRPS) | [`gee/01_flood_extent.js`](gee/01_flood_extent.js) | [step 1](results/step1_flood_extent.md), [map](results/figures/fig1_flood_frequency.png) |
| 2 | Flood susceptibility, Random Forest with spatial cross-validation | [`gee/02_susceptibility.js`](gee/02_susceptibility.js) | [step 2](results/step2_susceptibility.md), [map](results/figures/fig2_susceptibility.png) |
| 3 | Buildings (Google Open Buildings) and population (GHSL 2025) by class | [`gee/03_exposure.js`](gee/03_exposure.js) | [step 3](results/step3_exposure.md) |
| 3b | Schools and health facilities (OpenStreetMap) | [`gee/03b_facilities.js`](gee/03b_facilities.js) | [step 3b](results/step3b_facilities.md) |
| 3c | Roads (OpenStreetMap) | [`tools/road_exposure.py`](tools/road_exposure.py) | [step 3c](results/step3c_roads.md), [map](results/figures/fig3_exposure.png) |
| 4 | Export of layers for maps | [`gee/04_export_maps.js`](gee/04_export_maps.js), [`tools/make_maps.py`](tools/make_maps.py) | `data/gee/` |

## Main limitations

- Radar under-detects flooding in dense built-up areas and misses short flash floods; the rain dates come from one CHIRPS grid point for central Lagos.
- The susceptibility model uses 30–90 m terrain and drainage data, so small drains, culverts and blocked channels are not represented. Kappa (0.44) shows moderate skill.
- Part of the high-susceptibility area is the Omu Creek channel and its open-water margins rather than built land.
- Population (GHSL) and buildings (Open Buildings) are modelled datasets, and OpenStreetMap facility coverage is poor.
- No field validation yet.

## Next (Phase 2)

Field check of flood-prone streets, mapping missing schools and clinics in OpenStreetMap, and sharing a short results brief with Lagos flood-management agencies.

## Data credits

Sentinel-1 and Sentinel-2: Copernicus / ESA · Copernicus DEM GLO-30 · MERIT Hydro (Yamazaki et al. 2019) · JRC Global Surface Water · CHIRPS (Climate Hazards Center) · Google Open Buildings v3 · JRC GHSL GHS-POP 2025 · OpenStreetMap contributors (ODbL).
