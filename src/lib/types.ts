import type { Lang } from "./i18n";

export type Currency = "EUR" | "ZAR" | "AUD" | "BRL";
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
  origin: string; // IATA code, e.g. LIS, JNB, SYD
  destination: string; // first stop's code (kept for older orders)
  tripType: TripType;
  country?: string; // ISO-2, when tripType is "country"
  stops: Stop[]; // cities in visiting order; nights add up to days - 1
  flightPattern: FlightPattern;
  extras: Extras;
  ownFlights?: boolean; // the traveller already has flights: departDate is the day they land, and no flight is searched or counted
  carHire?: CarHire; // only when the traveller asks for a hire car
  departDate: string; // YYYY-MM-DD
  days: number;
  flexDays: number; // +/- days of flexibility
  cabin: Cabin;
  returnCabin?: Cabin; // split cabin
  adults: number;
  childAges: number[];
  stayType?: "hotel" | "home"; // home: one whole apartment or house; see stay.ts. Older orders have none and are hotels
  rooms: number; // hotel rooms, or bedrooms in a home
  budget: number; // hard cap, in `currency`
  currency: Currency;
  hotelStars: number; // required hotel level (2–5); for a home, its level on the same scale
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
  billing?: BillingDetails;
  country: string; // where the customer lives (or the business is), ISO code; decides VAT
  business?: boolean; // buying for a business
  phone?: string; // Assisted Booking only, for the call centre
  callTime?: CallTime;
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
  /** The larger airport in the traveller's own country where this leg connects, when their city has no direct flight. */
  via?: string;
  /** The actual flights on this leg, when a live supplier named them. Hidden in the free preview. */
  flights?: FlightSegment[];
}

/** One flight within a leg, e.g. TAP Air Portugal TP 1234, LIS 07:40 → FRA 11:20. */
export interface FlightSegment {
  airline: string; // marketing (ticket-selling) airline
  airlineCode: string; // IATA code, e.g. "TP"
  flightNumber: string; // e.g. "TP 1234"
  operatedBy?: string; // set when another airline flies it
  from: string;
  to: string;
  departAt: string; // local "YYYY-MM-DDTHH:MM"
  arriveAt: string;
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
  price: number; // total for all travellers, before extra bags. Links: providers/flight-links.ts
  source: string;
  /** Legs priced one by one although they share a cabin, so each is booked on its own. */
  separate?: boolean;
  /** Where each ticket is booked, when the supplier gave the airline's own link. Looked up only for paid Blueprints. */
  tickets?: FlightTicket[];
}

export interface FlightTicket {
  legs: number[]; // positions in FlightOption.legs
  seller: string; // the airline, e.g. "Vueling"
  url: string;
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
  address?: string; // a named hotel's street address, from a live supplier
  board?: string; // e.g. "Breakfast included"
  refundable?: boolean;
  /** An apartment or house, not a hotel; prices are for the whole home. unit and sleeps: what the supplier calls the priced flat, and how many it takes. */
  home?: { bedrooms: number; compareUrl?: string; unit?: string; sleeps?: number };
}

/** Train, coach, ferry or flight between two cities of a multi-city trip. */
export interface HopOption {
  from: string;
  to: string;
  mode: "rail" | "flight" | "coach" | "ferry";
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

/** One priced piece of a line. Kept free of words, so it can be shown in every language. */
export interface CostPart {
  kind: "arrival" | "departure" | "transit" | "insurance" | "meals" | "seats";
  city?: string; // city code
  days?: number;
  flights?: number; // seats: how many flights are charged
  private?: boolean; // arrival and departure: a car with driver instead of train or bus
  amount: number;
}

export interface PlanLine {
  category: "flights" | "lodging" | "intercity" | "car" | "transport" | "sightseeing" | "extras" | "buffer";
  label: string;
  amount: number;
  detail?: string;
  url?: string;
  parts?: CostPart[]; // transport and extras; they add up to amount
  edited?: boolean; // changed by staff, whose own words are then shown instead of the breakdown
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

/** "adjusted": over the cap as requested, but it fits with a lower cabin, hotel or home level. */
export type Verdict = "feasible" | "tight" | "adjusted" | "unrealistic";

export type Compromise =
  | { kind: "budget"; over: number }
  | { kind: "cabin"; way: "out" | "home"; asked: Cabin; offered: Cabin }
  | { kind: "hotel"; asked: number; offered: number }
  | { kind: "home"; asked: number; offered: number };

export interface BudgetCheckResult {
  verdict: Verdict;
  message: string;
  split: { flights: number; lodging: number; intercity: number; car: number; transport: number; sightseeing: number; extras: number; buffer: number };
  insights?: Insight[]; // free tips: season and cheaper dates
  cheapestPossible: number;
  /** Only when the verdict is "adjusted": what `split` changes about the request, and the lowest price of the request itself. */
  changes?: Compromise[];
  asRequested?: number;
  currency: Currency;
  usingLiveData: boolean;
  blueprintFee?: number; // current planning fee for this trip length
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

/** One automatic check on a Blueprint. "estimate" is never shown as verified. */
export interface PartCheck {
  part: string;
  status: "passed" | "failed" | "live" | "estimate";
  source: string;
  checkedAt: string;
  note: string; // shown to the customer
  needs?: string; // staff only: the API that would make this part live
}

/** needs_choice: the customer must accept a trade-off first. drafted: ready, but held until the confirmation email is sent. */
export type OrderStatus = "preview" | "awaiting_payment" | "paid" | "needs_choice" | "drafted" | "in_review" | "published" | "refunded";
export type Tier = "blueprint" | "assisted";

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  tier: Tier;
  check: BudgetCheckInput;
  lang?: Lang; // language the customer ordered in; older orders are English
  details?: BlueprintDetails;
  agreement?: Agreement;
  confirmationSentAt?: string; // email confirming the purchase and the agreement
  cancellation?: Cancellation;
  tradeoff?: Tradeoff;
  recheck?: Recheck;
  fee?: Money;
  paymentRef?: string;
  options?: PlanOption[];
  insights?: Insight[];
  itinerary?: DayPlan[];
  entry?: EntryNotes;
  reviewerNotes?: string;
  pricesVerifiedAt?: string; // set only when every priced part came from a live API
  checks?: PartCheck[]; // automatic checks from the last draft
  publishedAt?: string;
  demoPayment?: boolean;
  emailRequestedAt?: string;
  reminder?: { email: string; askedAt: string; sentAt?: string }; // only when the customer asked for one; removed once they pay
  emailSentAt?: string;
  change?: PlanChange;
  shareKey?: string; // address of the read-only page for travel companions; see share.ts
  assignedTo?: string; // staff id
  attribution?: Attribution;
  attempts?: PaymentAttempt[]; // every checkout started
  payments?: Payment[]; // every payment confirmed by the processor
  refunds?: Refund[];
  statusBeforeRefund?: OrderStatus;
  bookingRef?: string; // short reference customers quote; set when paid
  invoiceRequest?: InvoiceRequest;
  call?: AssistedCall;
}

export type CallTime = "any" | "morning" | "afternoon" | "evening" | "weekend";

/** Assisted Booking work by the call centre. */
export interface AssistedCall {
  agentId?: string; // staff id of whoever has it now
  agentName?: string;
  log: Array<{ at: string; by: string; outcome: "no_answer" | "call_again" | "done"; note: string }>;
  doneAt?: string;
}

/** What the customer ticked at checkout: the terms, and starting before the 14 days to cancel are over. */
export interface Agreement {
  at: string;
  termsVersion: string;
  startNow: true;
  words?: string; // the sentence they ticked, in their language
  blueprintFee?: number; // price of the Blueprint on its own then, for a partial refund of Assisted Booking
}

/** The closest plan falls short of what the customer asked for, so they choose before seeing any names or links. */
export interface Tradeoff {
  offeredAt: string;
  emailedAt?: string; // when we wrote to them that a choice is waiting
  answer?: "accepted" | "declined";
  answeredAt?: string;
}

/** The free price recheck. `now` is null when the supplier no longer offers it. */
export interface RecheckPart { category: "flights" | "lodging"; was: number; now: number | null; test: boolean }
export interface Recheck {
  at: string;
  plans: Array<{ key: PlanOption["key"]; title: string; parts: RecheckPart[]; total: number | null }>;
}

/** The one free change after delivery (change.ts). `before` is the first plan, until the customer goes back to it. */
export interface PlanChange {
  at: string;
  hotelStars?: number;
  departDate?: string;
  before?: Pick<Order, "check" | "options" | "itinerary" | "entry" | "checks" | "insights" | "recheck" | "pricesVerifiedAt">;
  revertedAt?: string;
}

/** The customer's notice that they cancel within the 14 days, or that they decline a trade-off. */
export interface Cancellation extends Money {
  at: string;
  name: string;
  acknowledgedAt?: string; // when we emailed them that we got it
}

/** Where the visitor came from, e.g. an ad's utm_source. No personal identifiers. */
export interface Attribution {
  source: string;
  campaign?: string;
}

/** What goes on the invoice. Anything left out falls back to the customer's name. */
export interface BillingDetails {
  name?: string; // person or company
  taxNumber?: string;
  address?: string;
  country?: string;
}

/** Every sale is invoiced anyway; this is a customer asking for their copy. */
export interface InvoiceRequest {
  requestedAt: string;
  status: "open" | "sent" | "declined";
  note?: string;
  changes?: BillingDetails; // given too late for the day's export, so the invoice may need correcting
}

export type Processor = "stripe" | "paystack" | "mock";
/** live: real money. test: processor test keys. demo: the pretend checkout page. */
export type PaymentMode = "live" | "test" | "demo";

export interface PaymentAttempt extends Money {
  ref: string; // Paystack reference or Stripe Checkout session id
  processor: Processor;
  mode: PaymentMode;
  tier: Tier;
  startedAt: string;
  place?: CustomerPlace; // moves to the payment once paid
  agreement?: Agreement; // what was ticked for this checkout
}

/** Where the customer is, and what shows it. Kept with the payment as proof for VAT. */
export interface CustomerPlace {
  country: string; // what the customer told us
  business: boolean;
  taxNumber?: string;
  vatCheck?: VatCheck;
  ip?: string;
  ipCountry?: string;
  address?: string; // billing address given to the payment company
  addressCountry?: string;
  cardCountry?: string; // country of the bank that issued the card
  simulated?: boolean; // demo payments pretend the address and card match
}

/** Answer from VIES, the EU's VAT number service. */
export interface VatCheck {
  number: string;
  country: string;
  status: "valid" | "invalid" | "unknown";
  name?: string;
  at: string;
}

export type VatTreatment = "portugal" | "country" | "eu_business" | "outside_eu" | "not_registered";

export interface VatDecision {
  treatment: VatTreatment;
  rate: number; // percent, included in the price
  country: string;
  reason: string;
  review: boolean; // a person should look at it
  decidedAt: string;
  by?: string; // set when a person decided
}

/** Who took a payment, copied at payment time so later settings changes don't alter it. */
export interface Seller {
  legalName: string;
  address: string;
  regNo: string;
  email: string;
  vatNumber: string;
  vatRate: number; // percent, included in the price; 0 when not registered
}

export interface Payment extends Money {
  ref: string;
  processor: Processor;
  mode: PaymentMode;
  tier: Tier;
  paidAt: string;
  receiptNo: string; // number on the proof of payment
  customerName: string;
  seller?: Seller;
  processorFee?: number; // what the processor kept, when it tells us
  processorId?: string; // Stripe payment intent
  recordedAt?: string; // when we learned of it; decides which daily export it is in
  invoiceNo?: string; // from the invoicing system
  place?: CustomerPlace;
  vat?: VatDecision;
  vatFix?: VatDecision; // decided after the day was handed over; vat stays as exported
}

/** requested: sending to the processor. check: we don't know if the processor accepted it. */
export type RefundStatus = "requested" | "pending" | "processed" | "failed" | "check";

export interface Refund extends Money {
  id: string;
  paymentRef: string;
  reason: string;
  via: "processor" | "manual" | "dashboard"; // dashboard: started in Paystack/Stripe directly
  status: RefundStatus;
  by: string;
  at: string;
  processorRef?: string;
  settledAt?: string; // when it was confirmed; decides which daily export it is in
  creditNoteNo?: string; // from the invoicing system
  error?: string;
}
