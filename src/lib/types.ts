export type Currency = "EUR" | "ZAR";
export type Cabin = "economy" | "premium_economy" | "business" | "first";
export type TradeoffPriority = "cabin" | "hotel" | "sightseeing";
export type HolidayType = "cultural" | "beach" | "city" | "adventure" | "nature" | "food" | "family" | "relaxation";
export type TravelReason = "holiday" | "honeymoon" | "anniversary" | "birthday" | "family" | "friends" | "solo" | "business_leisure" | "event" | "other";
export type Routing = "direct" | "flexible";
export type GroundMode = "public" | "private_transfer" | "rental_car" | "step_free" | "self";

/** Step 1 (free) fields from the business case intake schema. */
export interface BudgetCheckInput {
  origin: string; // IATA code, e.g. LIS, OPO, JNB, CPT
  destination: string; // IATA city/airport code, e.g. TYO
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

export interface FlightOption {
  id: string;
  carrier: string;
  outbound: string; // human summary, e.g. "LIS→IST→HND, 1 stop, 2h40 layover"
  inbound: string;
  outTimes: LegTimes;
  backTimes: LegTimes;
  cabinOut: Cabin;
  cabinBack: Cabin;
  stops: number;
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
  title: string;
  price: number; // all travellers
  durationHours: number;
  leadTimeWarning?: string;
  bookingUrl: string;
  source: string;
}

export interface PlanLine {
  category: "flights" | "lodging" | "transport" | "sightseeing" | "buffer";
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
  hotel: HotelOption;
  transfer: TransferOption;
  activities: ActivityOption[];
}

export type Verdict = "feasible" | "tight" | "unrealistic";

export interface BudgetCheckResult {
  verdict: Verdict;
  message: string;
  split: { flights: number; lodging: number; transport: number; sightseeing: number; buffer: number };
  cheapestPossible: number;
  currency: Currency;
  usingLiveData: boolean;
}

export interface DayPlan {
  day: number;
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
  itinerary?: DayPlan[];
  entry?: EntryNotes;
  reviewerNotes?: string;
  pricesVerifiedAt?: string;
  publishedAt?: string;
  demoPayment?: boolean;
  emailRequestedAt?: string;
  emailSentAt?: string;
}
