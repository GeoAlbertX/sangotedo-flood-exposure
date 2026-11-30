// Sangotedo–Ogombo flood exposure, step 2: flood susceptibility with Random Forest
// Albert Atta Asikpo, 2026
//
// Learns from places Sentinel-1 saw flooded in 2 or more of 7 events (step 1)
// and predicts flood susceptibility across the whole study box, including the
// built-up areas radar cannot see. Uses terrain and drainage predictors only, so
// the model does not learn "built-up = never floods" from radar blind spots.

var aoi = ee.Geometry.Rectangle([3.585, 6.445, 3.655, 6.510]);
var ASSETS = 'projects/shining-rampart-514608-s9/assets/';
Map.centerObject(aoi, 13);
Map.setOptions('HYBRID');
Map.addLayer(ee.Image().paint(aoi, 0, 2), {palette: ['yellow']}, 'Study area');

var count = ee.Image(ASSETS + 'sangotedo_flood_count');

// ---------------------------------------------------------------- predictors (30 m)
var dem = ee.ImageCollection('COPERNICUS/DEM/GLO30').select('DEM').filterBounds(aoi)
  .mosaic().setDefaultProjection('EPSG:4326', null, 30).rename('elevation');
var slope = ee.Terrain.slope(dem).rename('slope');
var merit = ee.Image('MERIT/Hydro/v1_0_1');
var hand = merit.select('hnd').rename('hand');                       // height above nearest drainage (m)
var logUpa = merit.select('upa').max(0.0001).log10().rename('log_upstream_area');

function distanceTo(mask, maxPx) {                                    // metres to nearest feature
  return mask.unmask(0).fastDistanceTransform(maxPx).sqrt().multiply(30)
    .reproject({crs: 'EPSG:4326', scale: 30});
}
var water = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('occurrence').gt(50);
var drains = merit.select('upa').gt(0.5);                             // channels draining > 0.5 km2
var distWater = distanceTo(water, 200).rename('dist_water');
var distDrain = distanceTo(drains, 200).rename('dist_drainage');

var predictors = dem.addBands([slope, hand, logUpa, distWater, distDrain]).clip(aoi);
var bands = predictors.bandNames();

// ---------------------------------------------------------------- labels
// 1 = flooded in 2+ events; 0 = never flooded and more than 100 m from any flooded pixel
// (pixels flooded only once are left out as uncertain)
var nearFlood = count.gt(0).focal_max(100, 'circle', 'meters');
var label = ee.Image(0).where(count.gte(2), 1).rename('flooded')
  .updateMask(count.gte(2).or(count.eq(0).and(nearFlood.not()))).toInt();

// spatial blocks (~1 km) assigned to 5 folds for spatial cross-validation
var ll = ee.Image.pixelLonLat();
var block = ll.select('longitude').multiply(100).floor()
  .add(ll.select('latitude').multiply(100).floor().multiply(1000));
var fold = block.multiply(7919).mod(5).toInt().rename('fold');

var samples = predictors.addBands(label).addBands(fold).stratifiedSample({
  numPoints: 0, classBand: 'flooded', region: aoi, scale: 30, seed: 42,
  classValues: [0, 1], classPoints: [1500, 600], geometries: true
});
print('Training samples by class (0 = dry, 1 = flooded): ' , ee.String.encodeJSON(samples.aggregate_histogram('flooded')));

// ---------------------------------------------------------------- spatial cross-validation
var cv = ee.FeatureCollection(ee.List.sequence(0, 4).map(function (k) {
  var train = samples.filter(ee.Filter.neq('fold', k));
  var test = samples.filter(ee.Filter.eq('fold', k));
  var rf = ee.Classifier.smileRandomForest(300).train(train, 'flooded', bands);
  var m = test.classify(rf).errorMatrix('flooded', 'classification');
  return ee.Feature(null, {fold: k, n_test: test.size(), accuracy: m.accuracy(), kappa: m.kappa()});
}));
print('Spatial CV by fold (accuracy, kappa):', ee.String.encodeJSON(cv.aggregate_array('accuracy')), ee.String.encodeJSON(cv.aggregate_array('kappa')));
print('Mean accuracy:', cv.aggregate_mean('accuracy'), 'Mean kappa:', cv.aggregate_mean('kappa'));

// ---------------------------------------------------------------- final model and map
var rfFinal = ee.Classifier.smileRandomForest(300).train(samples, 'flooded', bands);
print('Variable importance:', ee.String.encodeJSON(rfFinal.explain().get('importance')));

var rfProb = ee.Classifier.smileRandomForest(300).setOutputMode('PROBABILITY')
  .train(samples, 'flooded', bands);
var susc = predictors.classify(rfProb).rename('susceptibility');
var suscClass = susc.gte(0.33).add(susc.gte(0.66)).rename('class');   // 0 low, 1 medium, 2 high

Map.addLayer(susc, {min: 0, max: 1, palette: ['ffffcc', 'fd8d3c', 'bd0026']}, 'Flood susceptibility (0-1)');
Map.addLayer(count.selfMask(), {min: 1, max: 4, palette: ['9ecae1', '08306b']}, 'Radar flood frequency', false);
Map.addLayer(samples.filter(ee.Filter.eq('flooded', 1)), {color: '0000ff'}, 'Training: flooded', false);

var classArea = ee.Image.pixelArea().divide(1e6).addBands(suscClass).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'class'}),
  geometry: aoi, scale: 30, maxPixels: 1e10
});
print('Area by susceptibility class:', ee.List(classArea.get('groups')).map(function (g) {
  g = ee.Dictionary(g);
  var name = ee.List(['low', 'medium', 'high']).get(ee.Number(g.get('class')).int());
  return ee.String(name).cat(': ').cat(ee.Number(g.get('sum')).format('%.2f')).cat(' km2');
}).join('  |  '));

Export.image.toAsset({
  image: susc.addBands(suscClass).float(),
  description: 'sangotedo_susceptibility',
  assetId: ASSETS + 'sangotedo_susceptibility',
  region: aoi, scale: 30, maxPixels: 1e10
});
