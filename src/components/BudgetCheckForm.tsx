"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import CountryPicker from "./CountryPicker";
import { useLang } from "./LangProvider";
import NumberInput from "./NumberInput";
import PlacePicker from "./PlacePicker";
import { usePost } from "./usePost";
import { attribution } from "@/lib/attribution";
import { fmt as money, HOME_CURRENCY, planningFee, ROUGH_RATE } from "@/lib/currency";
import { compromiseText } from "@/lib/compromise";
import { addDays } from "@/lib/dates";
import { href } from "@/lib/i18n";
import { CABIN_LABEL, CABINS, CAR_CLASS_LABEL, HOLIDAY_TYPES, REASONS } from "@/lib/labels";
import { bedroomsFor, HOME_LEVEL, wantsHome } from "@/lib/stay";
import { countryInfo, findPlace, suggestStops, type CountryTrip, type PlaceChoice } from "@/lib/places";
import type {
  CarClass, CarHire,
  BudgetCheckInput, BudgetCheckResult, Cabin, Currency, FlightPattern, HolidayType, Stop, TravelReason, TripType,
} from "@/lib/types";

/** Where the form starts for each time zone set in the visitor's browser, which never leaves the browser. Elsewhere it starts in Lisbon. */
const HOME_BY_ZONE: Record<string, [code: string, name: string, country: string]> = {
  "Africa/Johannesburg": ["JNB", "Johannesburg", "ZA"], "Atlantic/Madeira": ["FNC", "Madeira (Funchal)", "PT"], "Atlantic/Azores": ["PDL", "Ponta Delgada (Azores)", "PT"],
  "Australia/Sydney": ["SYD", "Sydney", "AU"], "Australia/Melbourne": ["MEL", "Melbourne", "AU"], "Australia/Brisbane": ["BNE", "Brisbane", "AU"], "Australia/Perth": ["PER", "Perth", "AU"],
  "Australia/Adelaide": ["ADL", "Adelaide", "AU"], "Australia/Hobart": ["HBA", "Hobart", "AU"], "Australia/Darwin": ["DRW", "Darwin", "AU"],
  "America/Sao_Paulo": ["SAO", "São Paulo", "BR"], "America/Bahia": ["SSA", "Salvador", "BR"], "America/Recife": ["REC", "Recife", "BR"], "America/Fortaleza": ["FOR", "Fortaleza", "BR"],
  "America/Maceio": ["MCZ", "Maceió", "BR"], "America/Belem": ["BEL", "Belém", "BR"], "America/Santarem": ["STM", "Santarém", "BR"], "America/Araguaina": ["PMW", "Palmas", "BR"], "America/Manaus": ["MAO", "Manaus", "BR"],
  "America/Cuiaba": ["CGB", "Cuiabá", "BR"], "America/Campo_Grande": ["CGR", "Campo Grande", "BR"], "America/Porto_Velho": ["PVH", "Porto Velho", "BR"], "America/Rio_Branco": ["RBR", "Rio Branco", "BR"],
  "America/Boa_Vista": ["BVB", "Boa Vista", "BR"], "America/Noronha": ["FEN", "Fernando de Noronha", "BR"],
};

const TRIP_TABS: Array<[TripType, string, string]> = [
  ["single", "One place", "A city or resort"],
  ["multi", "Several cities", "Your own route, up to 5 stops"],
  ["country", "A whole country", "We suggest the cities and nights"],
];
const STAY_TYPES: Array<[NonNullable<BudgetCheckInput["stayType"]>, string, string]> = [
  ["hotel", "Hotel", "Rooms in a hotel, by star level."],
  ["home", "Apartment or house", "A whole place to yourselves, like on Airbnb. Often suits families and groups."],
];
const PATTERNS: Array<[FlightPattern, string, string]> = [
  ["open_jaw", "Into the first city, home from the last", "Usually the best value: no backtracking. Trains or short flights in between."],
  ["return", "Return to the same airport", "Simple return ticket. You travel back to your first city at the end."],
  ["multi_city", "Multi-city flights", "A flight between every city, on one booking where possible."],
];

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

const VERDICT = {
  feasible: { label: "Your budget works", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  tight: { label: "Tight, but it fits", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  adjusted: { label: "It fits at a lower level", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  unrealistic: { label: "This trip doesn't work as planned", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

export default function BudgetCheckForm({ countries }: { countries: CountryTrip[] }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const fmt = (n: number, c: Currency) => money(n, c, lang);
  // Places picked so far. The form starts with cities from places.ts, which it knows by itself.
  const [picked, setPicked] = useState<Record<string, PlaceChoice>>({});
  const suggestedCity = (code: string) => {
    for (const c of countries) for (const s of c.cities) if (s.code === code) return { name: s.name, country: c.code };
  };
  const cityName = (code: string) => picked[code]?.name ?? suggestedCity(code)?.name ?? t(findPlace(code)?.city ?? code);
  const countryOf = (code?: string) => (code ? picked[code]?.country ?? suggestedCity(code)?.country ?? findPlace(code)?.country : undefined);
  const choose = (then: (code: string) => void) => (p: PlaceChoice) => { setPicked((all) => ({ ...all, [p.code]: p })); then(p.code); };
  const [f, setF] = useState<BudgetCheckInput>({
    origin: "LIS", destination: "TYO", tripType: "single", stops: [], flightPattern: "open_jaw",
    extras: { insurance: false, dailySpend: false, seats: false },
    departDate: inDays(60), days: 8, flexDays: 0,
    cabin: "economy", adults: 1, childAges: [], rooms: 1, budget: 3200, currency: "EUR",
    hotelStars: 3, stayType: "hotel", routing: "flexible", holidayTypes: [], reason: "holiday",
  });
  const [route, setRoute] = useState<Stop[]>([{ code: "ROM", nights: 4 }, { code: "FLR", nights: 3 }, { code: "VCE", nights: 3 }]);
  const [country, setCountry] = useState("JP");
  const [car, setCar] = useState<CarHire | null>(null);
  const [split, setSplit] = useState(false);
  const [ownRooms, setOwnRooms] = useState(false); // the traveller set the rooms, so we leave them alone
  const [kids, setKids] = useState("");
  const { busy, setBusy, post } = usePost();
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<BudgetCheckResult | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const stepRef = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);
  const goTo = (n: 1 | 2) => { moved.current = true; setErr(null); setStep(n); };
  // The other step starts at the top, also for a screen reader. Not on the first load, which must not jump to the form.
  useEffect(() => {
    if (!moved.current) return;
    stepRef.current?.scrollIntoView({ block: "start" });
    stepRef.current?.focus({ preventScroll: true });
  }, [step]);
  const resultRef = useRef<HTMLDivElement>(null);
  // Bring the verdict into view as soon as it arrives; the form is long, so it is often off-screen.
  useEffect(() => {
    if (!res || !resultRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    resultRef.current.focus({ preventScroll: true });
  }, [res]);

  const toggleType = (type: HolidayType) =>
    setF((p) => ({ ...p, holidayTypes: p.holidayTypes.includes(type) ? p.holidayTypes.filter((x) => x !== type) : [...p.holidayTypes, type] }));
  const set = <K extends keyof BudgetCheckInput>(k: K, v: BudgetCheckInput[K]) => { setF((p) => ({ ...p, [k]: v })); setRes(null); };
  /** Until the traveller sets the bedrooms, they follow the size of the group. */
  const setGroup = (change: Partial<Pick<BudgetCheckInput, "adults" | "childAges" | "stayType">>) => {
    setF((p) => { const n = { ...p, ...change }; return ownRooms ? n : { ...n, rooms: wantsHome(n) ? bedroomsFor(n.adults + n.childAges.length) : 1 }; });
    setRes(null);
  };
  const setRoute2 = (r: Stop[]) => { setRoute(r); setRes(null); };

  const suggested = f.tripType === "country" ? suggestStops(countries.find((c) => c.code === country)?.cities ?? [], f.days, f.origin) : [];
  const stops: Stop[] = f.tripType === "multi" ? route : f.tripType === "country" ? suggested : [{ code: f.destination, nights: Math.max(1, f.days - 1) }];
  const home = wantsHome(f);
  const own = Boolean(f.ownFlights);
  const travellers = f.adults + f.childAges.length;
  const days = f.tripType === "multi" ? route.reduce((a, s) => a + s.nights, 0) + 1 : f.days;
  const several = stops.length > 1;
  const tripEnd = addDays(f.departDate, days - 1);
  const setC = <K extends keyof CarHire>(k: K, v: CarHire[K]) => { setCar((p) => (p ? { ...p, [k]: v } : p)); setRes(null); };
  function wantCar(yes: boolean) {
    setRes(null);
    if (!yes) return setCar(null);
    const first = stops[0]?.code ?? f.destination;
    const last = several && f.flightPattern !== "return" ? stops[stops.length - 1].code : first;
    setCar({
      pickupCity: first, pickupAt: "airport", pickupDate: f.departDate, pickupTime: "12:00",
      dropoffCity: last, dropoffAt: "airport", dropoffDate: tripEnd, dropoffTime: "10:00",
      carClass: "economy", transmission: "manual", driverAge: 30,
      extras: { childSeats: 0, gps: false, additionalDriver: false, fullCover: false },
    });
  }

  function onOrigin(p: PlaceChoice) {
    const { code } = p;
    const currency = HOME_CURRENCY[p.country] ?? "EUR";
    setPicked((all) => ({ ...all, [code]: p }));
    setRes(null);
    setF((p) => ({ ...p, origin: code, currency, budget: currency === p.currency ? p.budget : Math.round((p.budget / ROUGH_RATE[p.currency]) * ROUGH_RATE[currency]) }));
  }

  // The page is the same for everyone when it loads, so the visitor's own city is filled in afterwards.
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    const [code, name, country] = HOME_BY_ZONE[zone] ?? (zone.startsWith("Australia/") ? HOME_BY_ZONE["Australia/Sydney"] : []);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
    if (code && name && country) onOrigin({ code, name: t(name), country, where: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, before the visitor chooses
  }, []);

  function payload(): BudgetCheckInput {
    return {
      ...f,
      returnCabin: split ? f.returnCabin : undefined,
      days,
      country: f.tripType === "country" ? country : undefined,
      stops: f.tripType === "single" ? [] : stops,
      destination: stops[0]?.code ?? f.destination,
      flightPattern: several ? f.flightPattern : "return",
      carHire: car ?? undefined,
    };
  }

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (step === 1) {
      const empty = f.tripType === "multi" && route.some((r) => !r.code);
      setErr(empty ? t("Choose a city for every stop, or remove the empty one.") : null);
      return empty ? undefined : goTo(2);
    }
    setBusy(true); setErr(null); setRes(null);
    const r = await post<BudgetCheckResult>("/api/check", { ...payload(), lang, attribution: attribution() }, 45);
    if (r.ok) setRes(r.data);
    else setErr(r.error);
    setBusy(false);
  }

  async function startBlueprint() {
    setBusy(true); setErr(null);
    const r = await post<{ id: string }>("/api/orders", { check: payload(), lang, attribution: attribution() }, 90);
    if (r.ok) return router.push(href(lang, `/order/${r.data.id}`)); // stays busy until the next page opens
    setErr(r.error);
    setBusy(false);
  }

  const total = res ? Object.values(res.split).reduce((a, b) => a + b, 0) : 0;
  const fee = res?.blueprintFee ?? planningFee("blueprint", days, f.currency);
  const splitRows = res ? ([
    ["Flights", res.split.flights], ["Lodging", res.split.lodging], ["Between cities", res.split.intercity], ["Car hire", res.split.car],
    ["Local transport", res.split.transport], ["Sightseeing", res.split.sightseeing], ["Extras", res.split.extras], ["FX & fee buffer", res.split.buffer],
  ] as const).filter(([k, v]) => v > 0 || [own ? "" : "Flights", "Lodging", "FX & fee buffer"].includes(k)) : [];

  /** What this check really looks at, in the visitor's own choices. No steps are ticked off, because the server does them all at once. */
  const places = stops.map((s) => cityName(s.code)).join(", ");
  const checking = [
    ...(own ? [] : [`${t("Flights")}: ${cityName(f.origin)} → ${places}, ${t(CABIN_LABEL[f.cabin])}`, t(f.routing === "direct" ? "Direct flights only" : "Connections of 90 minutes or more")]),
    `${t("Lodging")}: ${home ? t("Apartment or house") : t(f.hotelStars === 2 ? "2-star (budget)" : `${f.hotelStars}-star`)}, ${t(days > 2 ? "{n} nights" : "{n} night", { n: days - 1 })}`,
    ...(several ? [t("Trains, coaches or short flights between your cities")] : []),
    t("Airport transfers, local transport and sights"),
    t("A buffer for exchange rates and fees"),
  ];

  const where = (w: "pickup" | "dropoff") => t(w === "pickup" ? "Pick up" : "Drop off");

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form onSubmit={check} className="card grid gap-4 sm:grid-cols-2 lg:col-span-3">
        <p ref={stepRef} tabIndex={-1} className="scroll-mt-6 text-sm font-semibold text-brand outline-none sm:col-span-2">{t(step === 1 ? "Step 1 of 2: your trip" : "Step 2 of 2: comfort and style")}</p>
        {step === 1 ? <>
        <div className="rounded-xl bg-brand-soft p-4 sm:col-span-2">
          <label className="label text-brand-dark" htmlFor="budget">{t("1. Your hard budget for the whole trip")}</label>
          <div className="flex gap-2">
            <select aria-label={t("Currency")} className="input max-w-32 flex-none" value={f.currency} onChange={(e) => set("currency", e.target.value as Currency)}>
              <option value="EUR">EUR €</option><option value="ZAR">ZAR R</option><option value="AUD">AUD $</option><option value="BRL">BRL R$</option>
            </select>
            <NumberInput id="budget" min={1} className="input text-lg font-semibold" value={f.budget} onValue={(n) => set("budget", n)} />
          </div>
          <p className="mt-1 text-xs text-slate-500">{t(own ? "Covers stays, travel between cities, local transport and sights, not the flights you already have. You can add meals in step 2." : f.extras.dailySpend ? "Covers flights, stays, travel between cities, local transport and sights, plus meals." : "Covers flights, stays, travel between cities, local transport and sights. Meals and shopping sit outside the cap unless you add them in step 2.")}</p>
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="label">{t("2. Where to?")}</legend>
          <div role="tablist" className={`grid gap-2 ${lang === "br" ? "sm:grid-cols-3" : "grid-cols-3"}`}>
            {TRIP_TABS.map(([k, l, sub]) => (
              <button type="button" role="tab" key={k} aria-selected={f.tripType === k} onClick={() => set("tripType", k)}
                className={`rounded-xl border px-3 py-2 text-left text-sm ${f.tripType === k ? "border-brand bg-brand text-white" : "border-slate-300 bg-white hover:border-brand"}`}>
                <span className="block font-semibold">{t(l)}</span>
                <span className={`block text-xs ${f.tripType === k ? "text-white/80" : "text-slate-500"}`}>{t(sub)}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="origin">{t("From")}</label>
          <PlacePicker id="origin" start near={countryOf(f.origin)} shown={`${cityName(f.origin)} (${f.origin})`} onPick={onOrigin} />
          <p className="mt-1 text-xs text-slate-500">{t("For now, trips start in Portugal, South Africa, Australia or Brazil, from any city with an airport. If there is no direct flight, we add the connection through a larger airport.")}</p>
        </div>
        {f.tripType === "single" && (
          <div>
            <label className="label" htmlFor="dest">{t("To")}</label>
            <PlacePicker id="dest" exclude={f.origin} onPick={choose((code) => set("destination", code))}
              shown={`${cityName(f.destination)} (${picked[f.destination]?.where ?? t(countryInfo(countryOf(f.destination) ?? "")?.name ?? "")})`} />
          </div>
        )}
        {f.tripType === "country" && (
          <div>
            <label className="label" htmlFor="country">{t("Country")}</label>
            <CountryPicker id="country" value={country} countries={countries} onPick={(c) => { setCountry(c); setRes(null); }} />
          </div>
        )}
        {f.tripType === "multi" && <div className="hidden sm:block" />}

        {f.tripType === "multi" && (
          <div className="sm:col-span-2">
            <p className="label">{t("Your route, in visiting order")}</p>
            <ol className="space-y-2">
              {route.map((s, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-5 text-sm font-semibold text-slate-500">{i + 1}</span>
                  <PlacePicker label={t("City {n}", { n: i + 1 })} shown={cityName(s.code)} exclude={f.origin} autoOpen={!s.code}
                    near={countryOf(route[i - 1]?.code) ?? countryOf(route[i + 1]?.code)}
                    onPick={choose((code) => setRoute2(route.map((x, j) => (j === i ? { ...x, code } : x))))} />
                  <div className="w-14 flex-none">
                    <NumberInput aria-label={t("Nights in city {n}", { n: i + 1 })} min={1} max={30} className="input text-center" value={s.nights}
                      onValue={(n) => setRoute2(route.map((x, j) => (j === i ? { ...x, nights: Math.max(1, n) } : x)))} />
                  </div>
                  <span className="text-xs text-slate-500">{t("nights")}</span>
                  <button type="button" className="text-sm text-slate-500 hover:text-rose-700 disabled:opacity-30" disabled={route.length <= 2}
                    onClick={() => setRoute2(route.filter((_, j) => j !== i))} aria-label={t("Remove city {n}", { n: i + 1 })}>✕</button>
                </li>
              ))}
            </ol>
            {route.length < 5 && (
              <button type="button" className="mt-2 text-sm font-semibold text-brand" onClick={() => setRoute2([...route, { code: "", nights: 3 }])}>
                + {t("Add a city")}
              </button>
            )}
          </div>
        )}

        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="mt-0.5" checked={own} onChange={(e) => { setF((p) => ({ ...p, ownFlights: e.target.checked || undefined, flightPattern: p.flightPattern === "multi_city" ? "open_jaw" : p.flightPattern })); setRes(null); }} />
          <span>{t("I already have my flights. Plan the rest of the trip with the budget I have left.")}</span>
        </label>
        <div>
          <label className="label" htmlFor="date">{t(own ? "Date you land" : "Departure date")}</label>
          <input id="date" type="date" className="input" min={inDays(3)} value={f.departDate} onChange={(e) => set("departDate", e.target.value)} required />
        </div>
        {f.tripType === "multi" ? (
          <div>
            <p className="label">{t("Trip length")}</p>
            <p className="py-2 text-sm">{t("{n} days", { n: days })} ({t(days > 2 ? "{n} nights" : "{n} night", { n: days - 1 })})</p>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="days">{t("Trip length (days)")}</label>
            <NumberInput id="days" min={2} max={60} className="input" value={f.days} onValue={(n) => set("days", n)} />
          </div>
        )}

        {f.tripType === "country" && suggested.length > 0 && (
          <div className="rounded-xl bg-brand-soft px-4 py-3 text-sm sm:col-span-2">
            <p className="font-semibold">{t("Suggested route:")} {suggested.map((s) => `${cityName(s.code)} (${t(s.nights > 1 ? "{n} nights" : "{n} night", { n: s.nights })})`).join(" → ")}</p>
            <button type="button" className="mt-1 text-xs font-semibold text-brand" onClick={() => { setRoute(suggested); set("tripType", "multi"); }}>
              {t("Change the cities or nights")}
            </button>
            <p className="mt-1 text-xs text-slate-600">{t("Before you book, check your government's travel advice. Some countries are unsafe to visit or have few flights.")}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:col-span-2">
          <div>
            <label className="label" htmlFor="adults">{t("Adults")}</label>
            <NumberInput id="adults" min={1} max={9} className="input" value={f.adults} onValue={(n) => setGroup({ adults: n })} />
          </div>
          <div>
            <label className="label" htmlFor="kids">{t("Child ages")}</label>
            <input id="kids" placeholder={t("e.g. 4, 9")} className="input" value={kids}
              onChange={(e) => { setKids(e.target.value); setGroup({ childAges: e.target.value.split(",").map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 17) }); }} />
          </div>
        </div>
        </> : <>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm sm:col-span-2">
          <p><b>{cityName(f.origin)} → {stops.map((s) => cityName(s.code)).join(", ")}</b> · {t("{n} days", { n: days })} · {t(travellers > 1 ? "{n} travellers" : "{n} traveller", { n: travellers })} · {fmt(f.budget, f.currency)}</p>
          <button type="button" className="font-semibold text-brand" onClick={() => goTo(1)}>← {t("Change my trip")}</button>
        </div>
        {several && (
          <fieldset className="sm:col-span-2">
            <legend className="label">{t("How should the flights work?")}</legend>
            <div className={`grid gap-2 ${own ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
              {PATTERNS.filter(([k]) => !own || k !== "multi_city").map(([k, l, sub]) => (
                <label key={k} className={`cursor-pointer rounded-xl border p-3 text-sm ${f.flightPattern === k ? "border-brand bg-brand-soft" : "border-slate-300"}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="pattern" checked={f.flightPattern === k} onChange={() => set("flightPattern", k)} />{t(l)}
                  </span>
                  <span className="mt-1 block text-xs text-slate-600">{t(sub)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!own && <>
        <div>
          <label className="label" htmlFor="cabin">{t(split ? "Outbound cabin" : "Cabin class")}</label>
          <select id="cabin" className="input" value={f.cabin} onChange={(e) => set("cabin", e.target.value as Cabin)}>
            {CABINS.map((c) => <option key={c} value={c}>{t(CABIN_LABEL[c])}</option>)}
          </select>
          <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={split} onChange={(e) => { setSplit(e.target.checked); if (e.target.checked && !f.returnCabin) set("returnCabin", f.cabin); }} /> {t("Different cabin on the way home")}
          </label>
          {several && <p className="mt-1 text-xs text-slate-500">{t("Applies to the long-haul flights. Flights between cities are economy.")}</p>}
        </div>
        {split ? (
          <div>
            <label className="label" htmlFor="rcabin">{t("Cabin home")}</label>
            <select id="rcabin" className="input" value={f.returnCabin ?? f.cabin} onChange={(e) => set("returnCabin", e.target.value as Cabin)}>
              {CABINS.map((c) => <option key={c} value={c}>{t(CABIN_LABEL[c])}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="flex">{t("Date flexibility")}</label>
            <select id="flex" className="input" value={f.flexDays} onChange={(e) => set("flexDays", Number(e.target.value))}>
              <option value={0}>{t("Exact dates")}</option><option value={1}>{t("± 1 day")}</option><option value={3}>{t("± 3 days")}</option>
            </select>
          </div>
        )}
        </>}
        <fieldset className="sm:col-span-2">
          <legend className="label">{t("Where would you like to stay?")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {STAY_TYPES.map(([k, l, sub]) => (
              <label key={k} className={`cursor-pointer rounded-xl border p-3 text-sm ${f.stayType === k ? "border-brand bg-brand-soft" : "border-slate-300"}`}>
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="stay" checked={f.stayType === k} onChange={() => setGroup({ stayType: k })} />{t(l)}
                </span>
                <span className="mt-1 block text-xs text-slate-600">{t(sub)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="stars">{t(home ? "Apartment or house level" : "Hotel level")}</label>
          <select id="stars" className="input" value={f.hotelStars} onChange={(e) => set("hotelStars", Number(e.target.value))}>
            {home ? Object.entries(HOME_LEVEL).map(([n, l]) => <option key={n} value={n}>{t(l).replace(/^./, (x) => x.toUpperCase())}</option>)
              : <><option value={2}>{t("2-star (budget)")}</option><option value={3}>{t("3-star")}</option><option value={4}>{t("4-star")}</option><option value={5}>{t("5-star")}</option></>}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="rooms">{t(home ? "Bedrooms" : "Rooms")}</label>
          <NumberInput id="rooms" min={1} max={5} className="input" value={f.rooms} onValue={(n) => { setOwnRooms(true); set("rooms", n); }} />
        </div>
        <div>
          <label className="label" htmlFor="reason">{t("Reason for travelling")}</label>
          <select id="reason" className="input" value={f.reason} onChange={(e) => set("reason", e.target.value as TravelReason)}>
            {REASONS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
          </select>
        </div>
        {!own && <fieldset className="sm:col-span-2">
          <legend className="label">{t("Flight routing")}</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="routing" checked={f.routing === "direct"} onChange={() => set("routing", "direct")} />{t("Direct flights only")}</label>
            <label className="flex items-center gap-2"><input type="radio" name="routing" checked={f.routing === "flexible"} onChange={() => set("routing", "flexible")} />{t("Flexible (connections of 90 minutes or more)")}</label>
          </div>
        </fieldset>}
        <fieldset className="sm:col-span-2">
          <legend className="label">{t("Do you need a hire car?")}</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="car" checked={!car} onChange={() => wantCar(false)} />{t("No")}</label>
            <label className="flex items-center gap-2"><input type="radio" name="car" checked={Boolean(car)} onChange={() => wantCar(true)} />{t("Yes, include car hire in my budget")}</label>
          </div>
          {car && (
            <div className="mt-3 grid gap-3 rounded-xl border border-brand-mist bg-brand-soft p-4 sm:grid-cols-2">
              {(["pickup", "dropoff"] as const).map((w) => (
                <div key={w} className="space-y-2">
                  <p className="text-sm font-semibold">{where(w)}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <PlacePicker label={`${where(w)}: ${t("City")}`} shown={cityName(car[`${w}City`])} near={countryOf(stops[0]?.code)} onPick={choose((code) => setC(`${w}City`, code))} />
                    <select aria-label={`${where(w)}: ${t("Location")}`} className="input" value={car[`${w}At`]} onChange={(e) => setC(`${w}At`, e.target.value as CarHire["pickupAt"])}>
                      <option value="airport">{t("Airport")}</option><option value="city">{t("City centre")}</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input aria-label={`${where(w)}: ${t("Date")}`} type="date" className="input" min={f.departDate} max={tripEnd} value={car[`${w}Date`]} onChange={(e) => setC(`${w}Date`, e.target.value)} />
                    <input aria-label={`${where(w)}: ${t("Time")}`} type="time" className="input" value={car[`${w}Time`]} onChange={(e) => setC(`${w}Time`, e.target.value)} />
                  </div>
                </div>
              ))}
              <div>
                <label className="label" htmlFor="carclass">{t("Car class")}</label>
                <select id="carclass" className="input" value={car.carClass} onChange={(e) => setC("carClass", e.target.value as CarClass)}>
                  {(Object.keys(CAR_CLASS_LABEL) as CarClass[]).map((k) => <option key={k} value={k}>{t(CAR_CLASS_LABEL[k])}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label" htmlFor="gearbox">{t("Gearbox")}</label>
                  <select id="gearbox" className="input" value={car.transmission} onChange={(e) => setC("transmission", e.target.value as CarHire["transmission"])}>
                    <option value="manual">{t("Manual")}</option><option value="automatic">{t("Automatic")}</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="dage">{t("Driver age")}</label>
                  <NumberInput id="dage" min={18} max={99} className="input" value={car.driverAge} onValue={(n) => setC("driverAge", n)} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:col-span-2">
                <label className="flex items-center gap-2 whitespace-nowrap">{t("Child seats")}
                  <NumberInput min={0} max={4} className="input w-16" value={car.extras.childSeats} onValue={(n) => setC("extras", { ...car.extras, childSeats: n })} />
                </label>
                {([["additionalDriver", "Additional driver"], ["gps", "GPS"], ["fullCover", "Zero-excess cover"]] as const).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2">
                    <input type="checkbox" checked={car.extras[k]} onChange={(e) => setC("extras", { ...car.extras, [k]: e.target.checked })} />{t(l)}
                  </label>
                ))}
              </div>
              <p className="text-xs text-slate-600 sm:col-span-2">{t("We add a fuel and tolls allowance, airport and one-way fees, and a young-driver fee if the driver is under 25.")}</p>
            </div>
          )}
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="label">{t("Type of holiday (pick any)")}</legend>
          <div className="flex flex-wrap gap-2">
            {HOLIDAY_TYPES.map(([k, l]) => (
              <button type="button" key={k} aria-pressed={f.holidayTypes.includes(k)} onClick={() => toggleType(k)}
                className={`rounded-full border px-3 py-1 text-sm ${f.holidayTypes.includes(k) ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand"}`}>
                {t(l)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="label">{t("Also count inside my budget (optional)")}</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {([["insurance", "Travel insurance"], ["dailySpend", "Meals & spending money"], ["seats", "Seat selection"]] as const).filter(([k]) => !own || k !== "seats").map(([k, l]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" checked={f.extras[k]} onChange={(e) => set("extras", { ...f.extras, [k]: e.target.checked })} />{t(l)}
              </label>
            ))}
          </div>
        </fieldset>
        </>}
        <div className="sm:col-span-2">
          <button className="btn w-full" disabled={busy}>{step === 1 ? <>{t("Next: comfort and style")} →</> : busy ? t("Checking…") : t("Check if my budget works (free)")}</button>
          {err && !res && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
        </div>
      </form>

      <div ref={resultRef} tabIndex={-1} className="scroll-mt-6 outline-none lg:col-span-2" aria-live="polite">
        {busy && !res ? (
          <div className="card text-sm">
            <p className="font-semibold">{t("Checking your {amount} budget…", { amount: fmt(f.budget, f.currency) })}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded bg-brand-mist"><div className="h-full w-1/3 rounded bg-brand motion-safe:animate-[slide_1.4s_ease-in-out_infinite]" /></div>
            <p className="mt-4 text-slate-600">{t("We're adding up:")}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">{checking.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        ) : !res ? (
          <div className="card bg-brand-soft/60 text-sm text-slate-600">
            <p className="font-semibold text-ink">{t("What you get in under 15 seconds")}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>{t("A verdict: feasible, tight or unrealistic")}</li>
              <li>{t("A split across flights, stays, travel between cities, car hire, transport and sights")}</li>
              <li>{t("The lowest realistic total for this trip")}</li>
              <li>{t("Season and cheaper-date tips")}</li>
            </ul>
            {lang === "br" && <p className="mt-3 font-semibold text-ink">{t("All in one place, simple and fast.")}</p>}
          </div>
        ) : (
          <div className="card">
            <div className={`rounded-lg border px-3 py-2 text-sm font-semibold ${VERDICT[res.verdict].cls}`}>{t(VERDICT[res.verdict].label)}</div>
            <p className="mt-3 text-sm text-slate-700">{res.message}</p>
            {res.changes?.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-semibold text-ink">
                {res.changes.map((c, i) => <li key={i}>{compromiseText(c, t, (n) => fmt(n, res.currency))}</li>)}
              </ul>
            ) : null}
            {several && <p className="mt-2 text-xs text-slate-600">{t("Route:")} {stops.map((s) => `${cityName(s.code)} ${t("{n}n", { n: s.nights })}`).join(" → ")}</p>}
            {res.cheapestPossible > 0 && <dl className="mt-4 space-y-2 text-sm">
              {splitRows.map(([k, v]) => (
                <div key={k}>
                  <div className="flex justify-between"><dt>{t(k)}</dt><dd className="font-mono">{fmt(v, res.currency)}</dd></div>
                  <div className="h-1.5 rounded bg-brand-mist"><div className="h-1.5 rounded bg-brand" style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
                </div>
              ))}
              <div className="flex justify-between border-t pt-2 font-semibold"><dt>{t(res.verdict === "adjusted" ? "Total at the lower level" : res.verdict === "unrealistic" ? "Lowest possible version" : "Estimated total")}</dt><dd className="font-mono">{fmt(total, res.currency)}</dd></div>
              {res.asRequested ? (
                <div className="flex justify-between text-slate-600">
                  <dt>{t("What you chose")}</dt>
                  <dd className="text-right font-mono">{fmt(res.asRequested, res.currency)}<span className="block font-sans text-xs text-rose-700">{t("{amount} over your cap", { amount: fmt(res.asRequested - f.budget, res.currency) })}</span></dd>
                </div>
              ) : null}
              {Math.round(res.cheapestPossible) < Math.round(total) && <div className="flex justify-between text-slate-500"><dt>{t("Lowest possible version")}</dt><dd className="font-mono">{fmt(res.cheapestPossible, res.currency)}</dd></div>}
            </dl>}
            {res.insights?.length ? (
              <ul className="mt-4 space-y-2">
                {res.insights.map((i) => (
                  <li key={i.title} className="rounded-lg bg-brand-soft px-3 py-2 text-xs text-slate-700"><span className="font-semibold text-ink">{i.title}.</span> {i.text}</li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3 text-xs text-slate-500">{t("Estimate only. Next, preview your Blueprint free before you decide to buy it ({amount}).", { amount: fmt(fee, f.currency) })}</p>
            {res.cheapestPossible > 0 && (res.verdict !== "unrealistic" || res.cheapestPossible <= f.budget) ? (
              <button onClick={startBlueprint} className="btn mt-4 w-full" disabled={busy}>{busy ? t("Preparing your preview…") : t("See my Blueprint preview (free)")}</button>
            ) : null}
            {err && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
