import type { ActivityOption, BudgetCheckInput, Cabin, FlightOption, HotelOption, TransferOption } from "../types";

export interface SearchContext {
  check: BudgetCheckInput;
  returnDate: string;
  nights: number;
  maxStops?: number;
  bags?: number;
}

export interface FlightProvider {
  name: string;
  search(ctx: SearchContext, cabinOut: Cabin, cabinBack: Cabin): Promise<FlightOption[]>;
}
export interface HotelProvider {
  name: string;
  search(ctx: SearchContext, stars: number): Promise<HotelOption[]>;
}
export interface TransferProvider {
  name: string;
  search(ctx: SearchContext): Promise<TransferOption[]>;
}
export interface ActivityProvider {
  name: string;
  search(ctx: SearchContext): Promise<ActivityOption[]>;
}
