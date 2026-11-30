// Sangotedo–Ogombo flood exposure, step 3: buildings and people exposed
// Albert Atta Asikpo, 2026
//
// Counts buildings (Google Open Buildings v3) and people (GHSL population 2025)
// in each flood-susceptibility class (step 2) and in radar-flooded areas (step 1).

var aoi = ee.Geometry.Rectangle([3.585, 6.445, 3.655, 6.510]);
var ASSETS = 'projects/shining-rampart-514608-s9/assets/';
Map.centerObject(aoi, 14);
Map.setOptions('HYBRID');

var susc = ee.Image(ASSETS + 'sangotedo_susceptibility');
var suscClass = susc.select('class');                     // 0 low, 1 medium, 2 high
var count = ee.Image(ASSETS + 'sangotedo_flood_count');

// ---------------------------------------------------------------- buildings
var buildings = ee.FeatureCollection('GOOGLE/Research/open-buildings/v3/polygons')
  .filterBounds(aoi)
  .filter(ee.Filter.gte('confidence', 0.70));              // keep reliable footprints

// susceptibility class and radar flood frequency at each building
var withClass = suscClass.addBands(count.rename('flood_count')).reduceRegions({
  collection: buildings.map(function (b) { return b.centroid(1); }),
  reducer: ee.Reducer.max(), scale: 10
});

var byClass = ee.Dictionary(withClass.aggregate_histogram('class'));
print('Buildings (confidence >= 0.70) in study box:', buildings.size());
print('Buildings by susceptibility class (0 low, 1 medium, 2 high):', ee.String.encodeJSON(byClass));
print('Buildings in radar-flooded spots (>= 1 event):',
      withClass.filter(ee.Filter.gte('flood_count', 1)).size());

// ---------------------------------------------------------------- population
var pop = ee.ImageCollection('JRC/GHSL/P2023A/GHS_POP')
  .filter(ee.Filter.date('2025-01-01', '2025-12-31')).first().select('population_count');

// spread each 100 m population cell evenly over its area, then count at 30 m
// (reading the class map at 100 m would average the classes)
var popDensity = pop.divide(ee.Image.pixelArea().reproject(pop.projection()));  // people per m2
var pop30 = popDensity.multiply(ee.Image.pixelArea()).rename('pop');
var classInt = suscClass.round().toInt().reproject({crs: 'EPSG:4326', scale: 30});
var popByClass = pop30.addBands(classInt).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'class'}),
  geometry: aoi, scale: 30, crs: 'EPSG:4326', maxPixels: 1e10
});
print('Total population in box (GHSL 2025, approx.):',
      pop.reduceRegion({reducer: ee.Reducer.sum(), geometry: aoi, scale: 100}).get('population_count'));
print('Population by susceptibility class:', ee.List(popByClass.get('groups')).map(function (g) {
  g = ee.Dictionary(g);
  var name = ee.List(['low', 'medium', 'high']).get(ee.Number(g.get('class')).int());
  return ee.String(name).cat(': ').cat(ee.Number(g.get('sum')).format('%.0f'));
}).join('  |  '));

// ---------------------------------------------------------------- map
Map.addLayer(susc.select('susceptibility'), {min: 0, max: 1, palette: ['ffffcc', 'fd8d3c', 'bd0026']},
             'Flood susceptibility', true, 0.7);
var highBld = withClass.filter(ee.Filter.eq('class', 2));
Map.addLayer(highBld, {color: 'ff00ff'}, 'Buildings in HIGH susceptibility');

// ---------------------------------------------------------------- export building table
Export.table.toDrive({
  collection: withClass.select(['class', 'flood_count']),
  description: 'sangotedo_buildings_exposure',
  fileFormat: 'CSV'
});
