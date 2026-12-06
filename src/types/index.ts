/** Shared dashboard view models used by pages that don't go through `services/api` DTOs. */

export interface Branch {
  id: string;
  merchantId: string;
  merchantName: string;
  name: string;
  district: string;
  address: string;
  lat: number | null;
  lng: number | null;
  geoConfidence: number;
  placeMatch: string | null;
  status: 'Active' | 'Unverified' | 'Inactive';
  lastVerified: string | null;
}
