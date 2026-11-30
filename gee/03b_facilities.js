// Sangotedo–Ogombo flood exposure, step 3b: schools and health facilities
// Albert Atta Asikpo, 2026
//
// Facilities mapped in OpenStreetMap inside the study box (downloaded 30 Nov 2026
// with the Overpass API; (c) OpenStreetMap contributors, ODbL). Coverage is poor:
// only 17 facilities for ~120,000 people, so these counts are a minimum.

var aoi = ee.Geometry.Rectangle([3.585, 6.445, 3.655, 6.510]);
var ASSETS = 'projects/shining-rampart-514608-s9/assets/';
Map.centerObject(aoi, 13);
Map.setOptions('HYBRID');

var susc = ee.Image(ASSETS + 'sangotedo_susceptibility');

var facilities = ee.FeatureCollection([
  ee.Feature(ee.Geometry.Point([3.58522, 6.46278]), {name: 'Eti-Osa', type: 'hospital', group: 'health', osm_id: 'node/8813093194'}),
  ee.Feature(ee.Geometry.Point([3.58506, 6.46744]), {name: 'Pharmacy', type: 'pharmacy', group: 'health', osm_id: 'node/8813139036'}),
  ee.Feature(ee.Geometry.Point([3.62915, 6.47049]), {name: 'Christ The Rock Of Ages International School', type: 'school', group: 'education', osm_id: 'node/11121934209'}),
  ee.Feature(ee.Geometry.Point([3.62956, 6.47315]), {name: 'Safeway hospital', type: 'hospital', group: 'health', osm_id: 'node/11121934213'}),
  ee.Feature(ee.Geometry.Point([3.62856, 6.47175]), {name: 'Crane College', type: 'school', group: 'education', osm_id: 'node/11121934218'}),
  ee.Feature(ee.Geometry.Point([3.62835, 6.47043]), {name: 'Crane Schools', type: 'school', group: 'education', osm_id: 'node/11121934219'}),
  ee.Feature(ee.Geometry.Point([3.63097, 6.47361]), {name: 'Caremax Hospital', type: 'hospital', group: 'health', osm_id: 'node/11121934221'}),
  ee.Feature(ee.Geometry.Point([3.63250, 6.47226]), {name: 'Sangotedo Primary Health Care Center', type: 'hospital', group: 'health', osm_id: 'node/11121946405'}),
  ee.Feature(ee.Geometry.Point([3.58654, 6.47565]), {name: 'Lightlead Achievers Academy', type: 'prep_school', group: 'education', osm_id: 'node/12762754076'}),
  ee.Feature(ee.Geometry.Point([3.58812, 6.46603]), {name: 'Greater Scholars International School', type: 'school', group: 'education', osm_id: 'way/539288411'}),
  ee.Feature(ee.Geometry.Point([3.60342, 6.47223]), {name: 'Lagos Business School', type: 'college', group: 'education', osm_id: 'way/539288427'}),
  ee.Feature(ee.Geometry.Point([3.60972, 6.51068]), {name: 'Model College Badore', type: 'school', group: 'education', osm_id: 'way/785246549'}),
  ee.Feature(ee.Geometry.Point([3.61150, 6.50940]), {name: 'Primary Health Center, Badore', type: 'hospital', group: 'health', osm_id: 'way/785246570'}),
  ee.Feature(ee.Geometry.Point([3.63594, 6.47295]), {name: '(unnamed school)', type: 'school', group: 'education', osm_id: 'way/785331093'}),
  ee.Feature(ee.Geometry.Point([3.61300, 6.45093]), {name: '(unnamed school)', type: 'school', group: 'education', osm_id: 'way/793851327'}),
  ee.Feature(ee.Geometry.Point([3.64903, 6.47100]), {name: 'Dalet Hospital', type: 'clinic', group: 'health', osm_id: 'way/961289126'}),
  ee.Feature(ee.Geometry.Point([3.65181, 6.45656]), {name: 'Accolade House Montessori School', type: 'school', group: 'education', osm_id: 'way/974075747'})
]);

// susceptibility within 50 m of each facility (max), so a site on the edge of a risky patch counts
var checked = susc.select(['susceptibility', 'class']).reduceRegions({
  collection: facilities.map(function (f) { return f.buffer(50); }),
  reducer: ee.Reducer.max(), scale: 30
});

print('Facilities checked:', checked.size());
print('By class (0 low, 1 medium, 2 high):', ee.String.encodeJSON(checked.aggregate_histogram('class')));
print('Facilities in medium or high susceptibility:',
      checked.filter(ee.Filter.gte('class', 1)).map(function (f) {
        return ee.Feature(null, {name: f.get('name'), type: f.get('type'),
                                 susceptibility: ee.Number(f.get('susceptibility')).format('%.2f')});
      }));
print('Table (name | type | susceptibility):', checked.filter(ee.Filter.notNull(['susceptibility'])).map(function (f) {
  return ee.Feature(null, {row: ee.String(f.get('name')).cat(' | ').cat(f.get('type'))
    .cat(' | ').cat(ee.Number(f.get('susceptibility')).format('%.2f'))});
}).aggregate_array('row').join('\n'));

Map.addLayer(susc.select('susceptibility'), {min: 0, max: 1, palette: ['ffffcc', 'fd8d3c', 'bd0026']},
             'Flood susceptibility', true, 0.7);
Map.addLayer(facilities.filter(ee.Filter.eq('group', 'education')), {color: '00ffff'}, 'Schools (OSM)');
Map.addLayer(facilities.filter(ee.Filter.eq('group', 'health')), {color: 'ff00ff'}, 'Health facilities (OSM)');
