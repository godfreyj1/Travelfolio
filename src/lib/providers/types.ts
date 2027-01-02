import type { ActivityOption, BudgetCheckInput, Cabin, FlightOption, HopOption, HotelOption, TransferOption } from "../types";

export interface StopPlan {
  code: string;
  nights: number;
  checkin: string;
  checkout: string;
}

export interface SearchContext {
  check: BudgetCheckInput;
  returnDate: string;
  nights: number; // total nights
  itinerary: StopPlan[];
  maxStops?: number;
  bags?: number;
  /** For a Blueprint the customer has given their details for, not a free check or preview. */
  paid?: boolean;
}

export interface Slice {
  from: string; // airport/city code
  to: string;
  date: string;
  cabin: Cabin;
  longHaul: boolean;
}

export interface FlightProvider {
  name: string;
  search(ctx: SearchContext, slices: Slice[]): Promise<FlightOption[]>;
}
export interface HotelProvider {
  name: string;
  search(ctx: SearchContext, stop: StopPlan, stars: number): Promise<HotelOption[]>;
}
export interface TransferProvider {
  name: string;
  search(ctx: SearchContext): Promise<TransferOption[]>;
}
export interface HopProvider {
  name: string;
  hop(ctx: SearchContext, from: string, to: string, date: string): Promise<HopOption>;
}
export interface ActivityProvider {
  name: string;
  search(ctx: SearchContext): Promise<ActivityOption[]>;
}
