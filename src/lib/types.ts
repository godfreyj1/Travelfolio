export type Currency = "EUR" | "ZAR";
export type Cabin = "economy" | "premium_economy" | "business" | "first";
export type TradeoffPriority = "cabin" | "hotel" | "sightseeing";
export type HolidayType = "cultural" | "beach" | "city" | "adventure" | "nature" | "food" | "family" | "relaxation";
export type TravelReason = "holiday" | "honeymoon" | "anniversary" | "birthday" | "family" | "friends" | "solo" | "business_leisure" | "event" | "other";
export type Routing = "direct" | "flexible";
export type TripType = "single" | "multi" | "country";
/** return: in and out of the same airport; open_jaw: into the first city, home from the last; multi_city: a flight between every city. */
export type FlightPattern = "return" | "open_jaw" | "multi_city";

export interface Stop {
  code: string; // city code from places.ts
  nights: number;
}

/** Optional costs the traveller can choose to count inside the cap. */
export interface Extras {
  insurance: boolean;
  dailySpend: boolean;
  seats: boolean;
}

export type CarClass = "mini" | "economy" | "compact" | "intermediate" | "suv" | "premium" | "van";
export type CarSpot = "airport" | "city";

/** Hire car the traveller wants included. */
export interface CarHire {
  pickupCity: string; // city code from places.ts
  pickupAt: CarSpot;
  pickupDate: string; // YYYY-MM-DD
  pickupTime: string; // HH:MM
  dropoffCity: string;
  dropoffAt: CarSpot;
  dropoffDate: string;
  dropoffTime: string;
  carClass: CarClass;
  transmission: "automatic" | "manual";
  driverAge: number; // main driver
  extras: { childSeats: number; gps: boolean; additionalDriver: boolean; fullCover: boolean };
}

export interface CarOption {
  label: string;
  days: number;
  price: number; // rental incl. fees and chosen extras, all in request currency
  breakdown: string;
  bookingUrl: string;
  source: string;
}

export type GroundMode = "public" | "private_transfer" | "rental_car" | "step_free" | "self";

/** Step 1 (free) fields from the business case intake schema. */
export interface BudgetCheckInput {
  origin: string; // IATA code, e.g. LIS, OPO, JNB, CPT
  destination: string; // first stop's code (kept for older orders)
  tripType: TripType;
  country?: string; // ISO-2, when tripType is "country"
  stops: Stop[]; // cities in visiting order; nights add up to days - 1
  flightPattern: FlightPattern;
  extras: Extras;
  carHire?: CarHire; // only when the traveller asks for a hire car
  departDate: string; // YYYY-MM-DD
  days: number;
  flexDays: number; // +/- days of flexibility
  cabin: Cabin;
  returnCabin?: Cabin; // split cabin
  adults: number;
  childAges: number[];
  rooms: number;
  budget: number; // hard cap, in `currency`
  currency: Currency;
  hotelStars: number; // required hotel level (2–5)
  routing: Routing; // direct flights only, or flexible (connections ≥ 90 min)
  holidayTypes: HolidayType[];
  reason: TravelReason;
}

/** Step 2 (paid) fields. */
export interface BlueprintDetails {
  email: string;
  name: string;
  nationality: string; // ISO country
  secondNationality?: string;
  bags: 0 | 1 | 2;
  fareFlex: "nonrefundable" | "changeable";
  maxStops: 0 | 1 | 2;
  minLayoverHours: number;
  neighbourhood: "central" | "rail" | "any";
  ground: GroundMode[];
  priority: TradeoffPriority;
  notes?: string;
}

export interface Money {
  amount: number; // in request currency
  currency: Currency;
}

export interface FlightLeg {
  from: string;
  to: string;
  cabin: Cabin;
  summary: string; // e.g. "Lisbon → Tokyo, 1 stop, 2h40 connection"
  times: LegTimes;
}

export interface FlightOption {
  id: string;
  carrier: string;
  legs: FlightLeg[]; // every flight in the trip, in order
  cabinOut: Cabin; // cabin of the first (long-haul) flight
  cabinBack: Cabin; // cabin of the last flight home
  stops: number; // most stops on any leg
  bagsIncluded: number;
  bagFeeEach: number;
  refundable: boolean;
  price: number; // total for all travellers, before extra bags
  bookingUrl: string;
  source: string;
}

export interface LegTimes {
  date: string; // YYYY-MM-DD departure date
  depart: string; // local HH:MM
  arrive: string; // local HH:MM
  arriveDayOffset: number; // +1 if it lands the next day
  stops: number;
  minConnectionMinutes?: number; // shortest connection on this leg
}

export interface HotelOption {
  id: string;
  tier: string; // "<stars>-<area>", groups the same standard across cities
  city: string;
  checkin: string;
  name: string;
  stars: number;
  area: string;
  proximity: string; // e.g. "about 10 minutes' walk to Senso-ji"
  nightly: number; // per room
  taxesPerNight: number; // tourist tax etc. paid at property
  nights: number;
  rooms: number;
  bookingUrl: string;
  source: string;
}

/** Train, coach or flight between two cities of a multi-city trip. */
export interface HopOption {
  from: string;
  to: string;
  mode: "rail" | "flight" | "coach";
  label: string;
  price: number;
  minutes: number;
  date: string;
  bookingUrl?: string;
  source: string;
}

export interface TransferOption {
  id: string;
  label: string;
  price: number;
  minutes: number;
  bookingUrl?: string;
  source: string;
}

export interface ActivityOption {
  id: string;
  city: string;
  title: string;
  price: number; // all travellers
  durationHours: number;
  leadTimeWarning?: string;
  bookingUrl: string;
  source: string;
}

export interface PlanLine {
  category: "flights" | "lodging" | "intercity" | "car" | "transport" | "sightseeing" | "extras" | "buffer";
  label: string;
  amount: number;
  detail?: string;
  url?: string;
}

export interface PlanOption {
  key: "balanced" | "option_a" | "option_b";
  title: string;
  lines: PlanLine[];
  total: number;
  underCapBy: number;
  flight: FlightOption;
  hotels: HotelOption[]; // one per stop
  hops: HopOption[];
  car?: CarOption;
  transfer: TransferOption;
  activities: ActivityOption[];
}

export type Verdict = "feasible" | "tight" | "unrealistic";

export interface BudgetCheckResult {
  verdict: Verdict;
  message: string;
  split: { flights: number; lodging: number; intercity: number; car: number; transport: number; sightseeing: number; extras: number; buffer: number };
  insights?: Insight[]; // free tips: season and cheaper dates
  cheapestPossible: number;
  currency: Currency;
  usingLiveData: boolean;
}

export interface Insight {
  kind: "season" | "dates" | "money" | "watch" | "disruption";
  title: string;
  text: string;
}

export interface DayPlan {
  day: number;
  city?: string;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  advanceBooking: string[];
}

export interface EntryNotes {
  passportValidity: string;
  visa: string;
  transit: string;
  touristTax: string;
}

export type OrderStatus = "preview" | "awaiting_payment" | "paid" | "drafted" | "in_review" | "published" | "refunded";
export type Tier = "blueprint" | "assisted";

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  tier: Tier;
  check: BudgetCheckInput;
  details?: BlueprintDetails;
  fee?: Money;
  paymentRef?: string;
  options?: PlanOption[];
  insights?: Insight[];
  itinerary?: DayPlan[];
  entry?: EntryNotes;
  reviewerNotes?: string;
  pricesVerifiedAt?: string;
  publishedAt?: string;
  demoPayment?: boolean;
  emailRequestedAt?: string;
  emailSentAt?: string;
}
