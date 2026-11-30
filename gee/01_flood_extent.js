// Sangotedo–Ogombo flood exposure, step 1: flood extent from Sentinel-1 radar
// Albert Atta Asikpo, 2026
//
// PART A lists the Sentinel-1 radar images taken 0-3 days after the heaviest
// Lagos rain days since 2017 (from the CHIRPS record in climate-flood-research).
// PART B maps flooded land for ONE of those images: set EVENT_IMAGE_DATE below.

// ---------------------------------------------------------------- study area
var aoi = ee.Geometry.Rectangle([3.585, 6.445, 3.655, 6.510]);
Map.centerObject(aoi, 13);
Map.setOptions('HYBRID');
Map.addLayer(ee.Image().paint(aoi, 0, 2), {palette: ['yellow']}, 'Study area');

var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(aoi)
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .select('VV');

// ---------------------------------------------------------------- PART A
// Heaviest daily rainfall in Lagos since 2017 (CHIRPS, mm): 2023-06-15 (118),
// 2021-09-02 (88), 2024-10-28 (82), 2017-06-12 (80), 2019-09-19 (78),
// 2023-06-06 (73), 2018-09-08 (70), 2021-07-03 (69), 2024-10-17 (68), 2022-09-19 (66)
var events = ['2023-06-15', '2021-09-02', '2024-10-28', '2017-06-12', '2019-09-19',
              '2023-06-06', '2018-09-08', '2021-07-03', '2024-10-17', '2022-09-19'];

print('Radar images 0-3 days after each heavy-rain day:');
events.forEach(function (d) {
  var c = s1.filterDate(ee.Date(d), ee.Date(d).advance(4, 'day'));
  print(d, c.aggregate_array('system:time_start').map(function (t) {
    return ee.Date(t).format('YYYY-MM-dd');
  }), c.aggregate_array('orbitProperties_pass'));
});

// ---------------------------------------------------------------- PART B
// After running once, copy ONE date from the list above (e.g. '2023-06-16')
// into EVENT_IMAGE_DATE and click Run again.
var EVENT_IMAGE_DATE = '';

if (EVENT_IMAGE_DATE !== '') {
  var day = ee.Date(EVENT_IMAGE_DATE);
  var postCol = s1.filterDate(day, day.advance(1, 'day'));
  var first = ee.Image(postCol.first());
  var orbit = first.get('relativeOrbitNumber_start');

  // flood image and a dry-season reference (Dec-Feb before the event, same orbit)
  var post = postCol.mosaic().focal_median(30, 'circle', 'meters').clip(aoi);
  var year = day.get('year');
  var ref = s1.filter(ee.Filter.eq('relativeOrbitNumber_start', orbit))
    .filterDate(ee.Date.fromYMD(year, 1, 1).advance(-1, 'month'), ee.Date.fromYMD(year, 3, 1))
    .median().focal_median(30, 'circle', 'meters').clip(aoi);

  // masks: permanent water and steep ground
  var permanentWater = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('occurrence').gt(80).unmask(0);
  var dem = ee.ImageCollection('COPERNICUS/DEM/GLO30').select('DEM').filterBounds(aoi)
    .mosaic().setDefaultProjection('EPSG:4326', null, 30);
  var slope = ee.Terrain.slope(dem);

  // flooded = dark in the flood image AND at least 3 dB darker than the dry reference
  var flood = post.lt(-15).and(post.subtract(ref).lt(-3))
    .and(permanentWater.not()).and(slope.lt(5))
    .selfMask().rename('flood');

  Map.addLayer(ref, {min: -25, max: 0}, 'Dry-season reference (dB)', false);
  Map.addLayer(post, {min: -25, max: 0}, 'Flood-date image (dB)', false);
  Map.addLayer(flood, {palette: ['0080ff']}, 'Flooded (Sentinel-1)');

  var km2 = flood.multiply(ee.Image.pixelArea()).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: aoi, scale: 10, maxPixels: 1e10
  }).getNumber('flood').divide(1e6);
  print('Event image', EVENT_IMAGE_DATE, 'orbit', orbit, 'reference images',
        s1.filter(ee.Filter.eq('relativeOrbitNumber_start', orbit))
          .filterDate(ee.Date.fromYMD(year, 1, 1).advance(-1, 'month'), ee.Date.fromYMD(year, 3, 1)).size());
  print('Flooded area in study box (km2):', km2);

  // save for the next steps
  Export.image.toAsset({
    image: flood.unmask(0).toByte(),
    description: 'sangotedo_flood_' + EVENT_IMAGE_DATE.replace(/-/g, ''),
    assetId: 'projects/shining-rampart-514608-s9/assets/sangotedo_flood_' + EVENT_IMAGE_DATE.replace(/-/g, ''),
    region: aoi, scale: 10, maxPixels: 1e10
  });
}

// ---------------------------------------------------------------- PART C
// Compare all candidate radar dates in one run (flooded km2 for each).
// Dry-season reference: same satellite track, Nov-Mar of the two years before the image
function refCol(d, orb) {
  return s1.filter(ee.Filter.eq('relativeOrbitNumber_start', orb))
    .filterDate(d.advance(-2, 'year'), d)
    .filter(ee.Filter.calendarRange(11, 3, 'month'));
}

var pwMask = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('occurrence').gt(80).unmask(0);
var slopeImg = ee.Terrain.slope(ee.ImageCollection('COPERNICUS/DEM/GLO30').select('DEM')
  .filterBounds(aoi).mosaic().setDefaultProjection('EPSG:4326', null, 30));

function compareOne(dstr) {
  var d = ee.Date(dstr);
  var col = s1.filterDate(d, d.advance(1, 'day'));
  var orb = ee.Image(col.first()).get('relativeOrbitNumber_start');
  var refs = refCol(d, orb);
  var km = ee.Algorithms.If(refs.size().gt(0),
    col.mosaic().focal_median(30, 'circle', 'meters').clip(aoi)
      .subtract(refs.median().focal_median(30, 'circle', 'meters')).lt(-3)
      .and(col.mosaic().focal_median(30, 'circle', 'meters').lt(-15))
      .and(pwMask.not()).and(slopeImg.lt(5)).selfMask().rename('flood')
      .multiply(ee.Image.pixelArea()).reduceRegion({
        reducer: ee.Reducer.sum(), geometry: aoi, scale: 20, maxPixels: 1e10
      }).getNumber('flood').divide(1e6),
    -1);
  return ee.Feature(null, {date: dstr, flooded_km2: km, reference_images: refs.size()});
}

var CANDIDATES = ['2023-06-15', '2021-09-05', '2024-10-31', '2017-06-15', '2019-09-21',
                  '2023-06-08', '2018-09-09', '2024-10-19'];
var COMPARE = false;  // set to true to print flooded km2 for each date again

if (COMPARE) {
  var table = ee.FeatureCollection(CANDIDATES.map(compareOne));
  print('Flooded km2 by radar date (-1 = no reference images):',
        table.aggregate_array('date'), table.aggregate_array('flooded_km2'),
        table.aggregate_array('reference_images'));
}

// ---------------------------------------------------------------- PART D
// Flood frequency: in how many of the 8 events was each 10 m pixel flooded?
// (the 2018-09-09 date has only 2 reference images, so it is left out)
var EVENTS_FOR_COUNT = ['2023-06-15', '2021-09-05', '2024-10-31', '2017-06-15',
                        '2019-09-21', '2023-06-08', '2024-10-19'];

function floodMask(dstr) {
  var d = ee.Date(dstr);
  var col = s1.filterDate(d, d.advance(1, 'day'));
  var orb = ee.Image(col.first()).get('relativeOrbitNumber_start');
  var pst = col.mosaic().focal_median(30, 'circle', 'meters');
  var rf = refCol(d, orb).median().focal_median(30, 'circle', 'meters');
  return pst.subtract(rf).lt(-3).and(pst.lt(-15))
    .and(pwMask.not()).and(slopeImg.lt(5)).unmask(0).clip(aoi).rename('flood_count');
}

var floodCount = ee.ImageCollection(EVENTS_FOR_COUNT.map(floodMask)).sum().toByte();
Map.addLayer(floodCount.selfMask(), {min: 1, max: 4, palette: ['9ecae1', '4292c6', '08519c', '08306b']},
             'Flood frequency (number of events)');

var countArea = ee.Image.pixelArea().divide(1e6).addBands(floodCount).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'events'}),
  geometry: aoi, scale: 10, maxPixels: 1e10
});
print('Area flooded in N of 7 events:', ee.List(countArea.get('groups')).map(function (g) {
  g = ee.Dictionary(g);
  return ee.String('flooded in ').cat(ee.Number(g.get('events')).format('%d'))
    .cat(' events: ').cat(ee.Number(g.get('sum')).format('%.3f')).cat(' km2');
}));

Export.image.toAsset({
  image: floodCount,
  description: 'sangotedo_flood_count',
  assetId: 'projects/shining-rampart-514608-s9/assets/sangotedo_flood_count',
  region: aoi, scale: 10, maxPixels: 1e10
});

// Note: radar under-detects flooding between tall buildings (walls reflect the
// signal back), so dense built-up areas will be under-counted. The
// susceptibility model in step 2 covers that gap.
