const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'); const vm = require('vm'); const ts = require('typescript');
const source = fs.readFileSync('src/app/views/admin/management/tolls/tolls.component.ts', 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, experimentalDecorators: true } }).outputText;
const moduleExports = {}; vm.runInNewContext(js, { exports: moduleExports, require(name) { if (name === '@angular/core') return { Component: () => target => target }; return {}; }, Math, Map, Number, Array, JSON, String, console });
const Component = moduleExports.TollsComponent;
const observable = value => ({ subscribe: ({ next }) => next(value) });
function fixture() {
 let saved;
 const service = { getTollLocations: () => observable({ locations: saved ? [saved] : [] }), getTollVehicleTypes: () => observable({ vehicle_types: ['Car', 'Bus'] }), searchTollPlaces: () => observable({ places: [{ label: 'Test place', latitude: -6.8, longitude: 39.2 }] }), saveTollLocation: value => { saved = { ...value, _id: 'test-id' }; return observable({ success: true, location: saved }); } };
 return new Component(service);
}
test('search centers the map and can set a draft location', () => {
 const panel = fixture(); panel.ngOnInit(); panel.add(); panel.searchText = 'Test'; panel.search(); panel.goToPlace(panel.searchResults[0]); panel.useSearchPlace();
 assert.equal(panel.center.lat, -6.8); assert.equal(panel.selected.longitude, 39.2); assert.equal(panel.showDraftMarker, true);
});
test('successful save displays a marker and confirmation with typed rates', () => {
 const panel = fixture(); panel.ngOnInit(); panel.add(); panel.selected.name = 'Test toll'; panel.selected.rates = [{ vehicle_type: 'Van', amount: 300 }]; panel.save();
 assert.equal(panel.locations.length, 1); assert.equal(panel.message, 'Toll location saved.'); assert.equal(panel.rateCount, 1); assert.equal(panel.center.lat, panel.selected.latitude);
});
test('dragging pans without placing a location on release', () => {
 const panel = fixture(); panel.add(); const before = panel.selected.longitude, oldCenter = panel.center.lon;
 const target = { closest: () => null }; const map = { getBoundingClientRect: () => ({ width: 512 }), setPointerCapture: () => {} };
 panel.beginPan({ target, currentTarget: map, clientX: 100, clientY: 100, pointerId: 1 }); panel.movePan({ clientX: 150, clientY: 100 }); panel.endPan();
 panel.setMapPoint({ currentTarget: map, clientX: 150, clientY: 100 });
 assert.notEqual(panel.center.lon, oldCenter); assert.equal(panel.selected.longitude, before);
});
test('failed save does not report success or add an unsaved marker as saved', () => {
 const panel = fixture(); panel.ngOnInit(); panel.add(); panel.selected.name = 'Test toll';
 panel.service.saveTollLocation = () => ({ subscribe: ({ error }) => error({ status: 403 }) }); panel.save();
 assert.match(panel.message, /Sign in again/); assert.equal(panel.locations.length, 0); assert.equal(panel.saving, false);
});

test('direction controls move the map and Tanzania restores a national view', () => {
 const panel = fixture(); const start = panel.center.lon; panel.panMap(1, 0); assert.ok(panel.center.lon > start); panel.panMap(-1, 0); assert.ok(Math.abs(panel.center.lon - start) < 1e-8);
 const lat = panel.center.lat; panel.panMap(0, -1); assert.ok(panel.center.lat > lat);
 panel.centerTanzania(); assert.equal(panel.zoom, 5); assert.equal(panel.center.lat, -6.369); assert.equal(panel.center.lon, 34.8888);
});
