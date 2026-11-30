# Step 3b: Schools and health facilities

Script: [`gee/03b_facilities.js`](../gee/03b_facilities.js) · Data: OpenStreetMap via Overpass API, downloaded 30 Nov 2026 ([`data/osm/facilities.json`](../data/osm/facilities.json); © OpenStreetMap contributors, ODbL)

Each facility takes the highest susceptibility value within 50 m.

| Facility | Type | Susceptibility | Class |
|---|---|---|---|
| (unnamed school), 6.4509 °N 3.6130 °E | school | 0.45 | Medium |
| Greater Scholars International School | school | 0.40 | Medium |
| Eti-Osa (hospital) | hospital | 0.39 | Medium |
| Sangotedo Primary Health Care Center | health centre | 0.30 | Low (near threshold) |
| Lightlead Achievers Academy | school | 0.27 | Low |
| Pharmacy | pharmacy | 0.21 | Low |
| Primary Health Center, Badore | health centre | 0.16 | Low |
| Lagos Business School | college | 0.05 | Low |
| Dalet Hospital | clinic | 0.05 | Low |
| Christ The Rock Of Ages International School | school | 0.04 | Low |
| Crane College | school | 0.04 | Low |
| Crane Schools | school | 0.04 | Low |
| Caremax Hospital | hospital | 0.04 | Low |
| Safeway hospital | hospital | 0.03 | Low |
| (unnamed school), 6.4730 °N 3.6359 °E | school | 0.03 | Low |
| Accolade House Montessori School | school | 0.03 | Low |
| Model College Badore | school | — | Just outside the study box |

**Summary:** 3 of 16 facilities inside the box (two schools and one hospital) are in medium susceptibility; none are in high.

**Limitation:** OpenStreetMap lists only 17 schools and health facilities for an area of about 120,000 people, so coverage is far from complete and these counts are a minimum. Improving this (e.g. through a mapathon) would make the exposure figures more reliable.
