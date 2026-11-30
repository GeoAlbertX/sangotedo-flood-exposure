// Sangotedo–Ogombo flood exposure, step 4: export layers as GeoTIFF for maps and road analysis
// Albert Atta Asikpo, 2026
//
// Sends three files to a 'sangotedo' folder in Google Drive. Download them into
// sangotedo-flood-exposure/data/gee/ for the maps, the road check and the report.

var aoi = ee.Geometry.Rectangle([3.585, 6.445, 3.655, 6.510]);
var ASSETS = 'projects/shining-rampart-514608-s9/assets/';

var susc = ee.Image(ASSETS + 'sangotedo_susceptibility');
var count = ee.Image(ASSETS + 'sangotedo_flood_count');

// cloud-free Sentinel-2 true-colour background (dry season 2024-25)
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi).filterDate('2024-11-01', '2025-03-31')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .map(function (img) {
    var scl = img.select('SCL');
    return img.updateMask(scl.neq(3).and(scl.neq(8)).and(scl.neq(9)).and(scl.neq(10)));
  })
  .median().select(['B4', 'B3', 'B2']).clip(aoi);
var rgb = s2.visualize({min: 0, max: 2500, gamma: 1.2});

Map.centerObject(aoi, 13);
Map.addLayer(rgb, {}, 'Sentinel-2 background');
Map.addLayer(susc.select('susceptibility'), {min: 0, max: 1, palette: ['ffffcc', 'fd8d3c', 'bd0026']},
             'Flood susceptibility', true, 0.6);

Export.image.toDrive({image: susc.float(), description: 'sangotedo_susceptibility_tif',
  folder: 'sangotedo', fileNamePrefix: 'sangotedo_susceptibility', region: aoi, scale: 30,
  crs: 'EPSG:4326', maxPixels: 1e10});
Export.image.toDrive({image: count.toByte(), description: 'sangotedo_flood_count_tif',
  folder: 'sangotedo', fileNamePrefix: 'sangotedo_flood_count', region: aoi, scale: 10,
  crs: 'EPSG:4326', maxPixels: 1e10});
Export.image.toDrive({image: rgb, description: 'sangotedo_s2_background_tif',
  folder: 'sangotedo', fileNamePrefix: 'sangotedo_s2_background', region: aoi, scale: 10,
  crs: 'EPSG:4326', maxPixels: 1e10});
