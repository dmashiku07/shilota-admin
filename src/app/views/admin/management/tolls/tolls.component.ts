import { Component, OnInit } from '@angular/core';
import { OperationsReportingService } from '../../../../service/operations-reporting.service';

@Component({ standalone: false, selector: 'app-tolls', templateUrl: './tolls.component.html', styleUrls: ['./tolls.component.scss'] })
export class TollsComponent implements OnInit {
  locations: any[] = [];
  selected: any = null;
  message = '';
  zoom = 13;
  center = { lat: -6.8592, lon: 39.2998 };
  readonly mapSize = 512;
  private mapInitialized = false;

  constructor(private service: OperationsReportingService) {}
  ngOnInit() { this.load(); }
  load() {
    this.service.getTollLocations().subscribe({
      next: (data: any) => {
        this.locations = Array.isArray(data.locations) ? data.locations : [];
        if (this.message.startsWith('Unable to load')) this.message = '';
        if (!this.mapInitialized && this.locations.length) { this.fitLocations(); this.mapInitialized = true; }
      },
      error: () => this.message = 'Unable to load toll locations. Sign in again and retry.'
    });
  }
  get showDraftMarker() {
    if (!this.selected || this.selected.latitude == null || this.selected.longitude == null || this.selected.latitude === '' || this.selected.longitude === '') return false;
    const current = this.locations.find(location => location._id === this.selected._id);
    return !current || Number(current.latitude) !== Number(this.selected.latitude) || Number(current.longitude) !== Number(this.selected.longitude);
  }
  get activeCount() { return this.locations.filter(location => location.status === 'active').length; }
  get draftCount() { return this.locations.filter(location => location.status === 'draft').length; }
  get rateCount() { return this.locations.reduce((count, location) => count + (Array.isArray(location.rates) ? location.rates.length : 0), 0); }
  get ratesByVehicle() {
    const groups = new Map<string, { name: string; count: number; min: number; max: number }>();
    for (const location of this.locations) for (const rate of (Array.isArray(location.rates) ? location.rates : [])) {
      const name = String(rate.vehicle_type || '').trim(), amount = Number(rate.amount);
      if (!name || rate.amount == null || rate.amount === '' || !Number.isFinite(amount) || amount < 0) continue;
      const key = name.toLowerCase(), old = groups.get(key);
      if (old) { old.count++; old.min = Math.min(old.min, amount); old.max = Math.max(old.max, amount); }
      else groups.set(key, { name, count: 1, min: amount, max: amount });
    }
    return Array.from(groups.values()).sort((a, b) => a.name.localeCompare(b.name));
  }
  fitLocations() {
    const valid = this.locations.filter(location => location.latitude != null && location.longitude != null && location.latitude !== '' && location.longitude !== '' && Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude)) && Math.abs(Number(location.latitude)) <= 90 && Math.abs(Number(location.longitude)) <= 180);
    if (!valid.length) return;
    const latitudes = valid.map(location => Number(location.latitude)), longitudes = valid.map(location => Number(location.longitude));
    this.center = { lat: (Math.min(...latitudes) + Math.max(...latitudes)) / 2, lon: (Math.min(...longitudes) + Math.max(...longitudes)) / 2 };
    this.zoom = valid.length === 1 ? 14 : 3;
    if (valid.length > 1) for (let candidate = 15; candidate >= 3; candidate--) {
      this.zoom = candidate;
      if (valid.every(location => { const p = this.point(location); return p.left >= 40 && p.left <= 472 && p.top >= 40 && p.top <= 472; })) break;
    }
  }
  world(lat: number, lon: number) {
    const scale = 256 * Math.pow(2, this.zoom);
    const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180);
    return { x: (lon + 180) / 360 * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
  }
  get tiles() {
    const center = this.world(this.center.lat, this.center.lon);
    const startX = center.x - this.mapSize / 2, startY = center.y - this.mapSize / 2;
    const firstX = Math.floor(startX / 256), firstY = Math.floor(startY / 256);
    const items: any[] = [];
    for (let x = firstX; x <= Math.floor((startX + this.mapSize) / 256); x++) {
      for (let y = firstY; y <= Math.floor((startY + this.mapSize) / 256); y++) {
        const count = Math.pow(2, this.zoom);
        if (y >= 0 && y < count) items.push({ url: `https://tile.openstreetmap.org/${this.zoom}/${(x + count) % count}/${y}.png`, left: x * 256 - startX, top: y * 256 - startY });
      }
    }
    return items;
  }
  point(location: any) {
    const center = this.world(this.center.lat, this.center.lon), p = this.world(Number(location.latitude), Number(location.longitude));
    return { left: p.x - center.x + this.mapSize / 2, top: p.y - center.y + this.mapSize / 2 };
  }
  markerSummary(location: any) {
    const rates = (location.rates || []).map(rate => `${rate.vehicle_type}: TSh ${rate.amount}`).join(', ');
    return `${location.name} • ${location.status} • ${rates || 'No rates recorded'}`;
  }
  add() { this.selected = { name: '', latitude: this.center.lat, longitude: this.center.lon, radius_m: 100, status: 'draft', location_source: '', verified_at: null, rates: [] }; }
  select(location: any, event?: Event) { if (event) event.stopPropagation(); this.selected = JSON.parse(JSON.stringify(location)); if (this.selected.verified_at) this.selected.verified_at = String(this.selected.verified_at).slice(0, 10); }
  centerOnSelected() { if (this.selected && Number.isFinite(Number(this.selected.latitude)) && Number.isFinite(Number(this.selected.longitude))) this.center = { lat: Number(this.selected.latitude), lon: Number(this.selected.longitude) }; }
  setMapPoint(event: MouseEvent) {
    if (!this.selected) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const center = this.world(this.center.lat, this.center.lon), scale = 256 * Math.pow(2, this.zoom);
    const x = center.x + (event.clientX - rect.left) * this.mapSize / rect.width - this.mapSize / 2;
    const y = center.y + (event.clientY - rect.top) * this.mapSize / rect.height - this.mapSize / 2;
    this.selected.longitude = Math.round((x / scale * 360 - 180) * 1e6) / 1e6;
    this.selected.latitude = Math.round((Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI) * 1e6) / 1e6;
  }
  changeZoom(delta: number) { this.zoom = Math.max(3, Math.min(18, this.zoom + delta)); }
  addRate() { this.selected.rates.push({ vehicle_type: '', amount: null, source: '' }); }
  save() {
    this.message = '';
    this.service.saveTollLocation(this.selected).subscribe({ next: (data: any) => { this.selected = data.location || this.selected; this.centerOnSelected(); this.mapInitialized = true; this.message = 'Toll location saved.'; this.load(); }, error: (error) => this.message = error?.error?.message || 'Unable to save toll location.' });
  }
}
