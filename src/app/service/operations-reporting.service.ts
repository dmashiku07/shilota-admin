import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable()
export class OperationsReportingService {
  private readonly apiUrl = environment.apiUrl + '/admin';

  constructor(private http: HttpClient) {}

  private options(params: any = {}) {
    return {
      params,
      headers: new HttpHeaders({ Authorization: localStorage.getItem('authtoken') || '' })
    };
  }

  getLatraSummary() {
    return this.http.get(this.apiUrl + '/latra/summary', this.options());
  }

  getLatraSubmissions(params: any) {
    return this.http.get(this.apiUrl + '/latra/submissions', this.options(params));
  }

  getLatraSubmission(id: string) {
    return this.http.get(this.apiUrl + '/latra/submissions/' + id, this.options());
  }

  saveLatraCorrection(id: string, overrides: any) {
    return this.http.put(this.apiUrl + '/latra/submissions/' + id + '/correction', { overrides }, this.options());
  }

  retryLatraSubmission(id: string, overrides: any = {}) {
    return this.http.post(this.apiUrl + '/latra/submissions/' + id + '/retry', { overrides }, this.options());
  }

  getDisbursements(params: any) {
    return this.http.get(this.apiUrl + '/disbursements', this.options(params));
  }

  getTollVehicleTypes() { return this.http.get(this.apiUrl + '/tolls/vehicle-types', this.options()); }
  searchTollPlaces(query: string) { return this.http.get(this.apiUrl + '/tolls/search', this.options({ q: query })); }
  getTollLocations() { return this.http.get(this.apiUrl + '/tolls/locations', this.options()); }
  saveTollLocation(location: any) {
    const id = location._id;
    return id ? this.http.put(this.apiUrl + '/tolls/locations/' + id, location, this.options())
      : this.http.post(this.apiUrl + '/tolls/locations', location, this.options());
  }
}
