export interface Coordination {
  id: string;
  name: string;
  color: string;
  font_color: string;
  order_index: number;
}

export interface VehicleData {
  plate: string;
  model: string | null;
  fleet_type: string | null;
  balance: string | null;
  manufacturer: string | null;
  /** Fabricação/modelo, como a Neo informa: '2026/2027'. */
  year: string | null;
}

export interface Vehicle {
  id: string;
  plate: string;
  coordination_id: string | null;
}

export interface VehicleImage {
  id: string;
  vehicle_id: string;
  image_url: string;
}

export interface VehicleWithDetails extends VehicleData {
  coordination: Coordination | null;
  image_url: string | null;
  vehicle_id: string | null;
  fuel_type: string | null;
  description: string | null;
}

export type ViewMode = 'table' | 'card' | 'carousel';

export type FleetTab = 'fleet' | 'undefined' | 'favorites';

export type SortOption =
  | 'plate_asc'
  | 'plate_desc'
  | 'balance_asc'
  | 'balance_desc'
  | 'coordination_asc'
  | 'coordination_desc';

export interface UserPreferences {
  viewMode: ViewMode;
  selectedCoordinations: string[];
  activeTab: FleetTab;
  sortOption: SortOption;
  favoritePlates: string[];
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  viewMode: 'carousel',
  selectedCoordinations: [],
  activeTab: 'fleet',
  sortOption: 'balance_desc',
  favoritePlates: [],
};
