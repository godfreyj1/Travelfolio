/** Builds src/data/places.tsv and src/i18n/pt-cities.ts. See README.md in this folder. */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const src = path.resolve(process.argv[2] ?? "");
const need = createRequire(path.join(src, "x.js"));
const cities = need("all-the-cities");
const admin1 = Object.fromEntries(need("cities.json/admin1.json").map((a) => [a.code, a.name]));
const tz = need("tz-lookup");
const { feature } = need("topojson-client");
const lines = (f) => readFileSync(path.join(here, f), "utf8").split("\n").filter(Boolean);

const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[øðđłßæœı]/g, (c) => ({ ø: "o", ð: "d", đ: "d", ł: "l", ß: "ss", æ: "ae", œ: "oe", ı: "i" })[c]).replace(/['’`ʻ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const rad = (d) => (d * Math.PI) / 180;
const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2));

/** Names go into comma-separated lists and patterns on the site, so these characters can't be in them. */
const clean = (n) => n.split(/[,:]/)[0].replace(/["{}→·\t]/g, "").trim();

/** Cities already described by hand in src/lib/places.ts keep their code, and their other airports. */
const CURATED = {
  LIS: ["PT", "Lisbon"], OPO: ["PT", "Porto"], JNB: ["ZA", "Johannesburg", "HLA"], CPT: ["ZA", "Cape Town"], LON: ["GB", "London", "LHR LGW STN LTN LCY SEN"], PAR: ["FR", "Paris", "CDG ORY BVA"],
  BCN: ["ES", "Barcelona"], ROM: ["IT", "Rome", "FCO CIA"], AMS: ["NL", "Amsterdam"], IST: ["TR", "Istanbul", "SAW"], DXB: ["AE", "Dubai", "DWC"], TYO: ["JP", "Tokyo", "HND NRT"],
  BKK: ["TH", "Bangkok", "DMK"], HKT: ["TH", "Phuket"], MRU: ["MU", "Plaine Magnien"], SAO: ["BR", "São Paulo", "GRU CGH VCP"], RIO: ["BR", "Rio de Janeiro", "GIG SDU"], NYC: ["US", "New York City", "JFK EWR LGA"],
  SIN: ["SG", "Singapore"], ZNZ: ["TZ", "Zanzibar"], KYO: ["JP", "Kyoto"], OSA: ["JP", "Osaka", "KIX ITM UKB"], FLR: ["IT", "Florence"], VCE: ["IT", "Venice"], MAD: ["ES", "Madrid"], NCE: ["FR", "Nice"],
  CNX: ["TH", "Chiang Mai"], DUR: ["ZA", "Durban"], FAO: ["PT", "Faro"],
};
/** Cities with several airports: one code covers them all, as on airline sites. */
const METRO = { MIL: ["IT", "Milan", "MXP LIN BGY"], WAS: ["US", "Washington", "IAD DCA BWI"], CHI: ["US", "Chicago", "ORD MDW"], SPK: ["JP", "Sapporo", "CTS OKD"], SEL: ["KR", "Seoul", "ICN GMP"], BJS: ["CN", "Beijing", "PEK PKX"], SHA: ["CN", "Shanghai", "PVG SHA"], STO: ["SE", "Stockholm", "ARN BMA NYO VST"], MOW: ["RU", "Moscow", "SVO DME VKO ZIA"], BUE: ["AR", "Buenos Aires", "EZE AEP"], YTO: ["CA", "Toronto", "YYZ YTZ"], YMQ: ["CA", "Montréal", "YUL YHU"], BUH: ["RO", "Bucharest", "OTP BBU"], JKT: ["ID", "Jakarta", "CGK HLP"], TCI: ["ES", "Santa Cruz de Tenerife", "TFS TFN"] };
/** The main airport, where a city's nearest one isn't it. */
const PRIMARY = new Map([["JPnagoya", "NGO"], ["ISreykjavik", "KEF"], ["TWtaipei", "TPE"], ["AUmelbourne", "MEL"], ["USdallas", "DFW"], ["UShouston", "IAH"], ["USlos angeles", "LAX"], ["USmiami", "MIA"], ["USsan francisco", "SFO"], ["USorlando", "MCO"], ["USphoenix", "PHX"], ["DEberlin", "BER"], ["DEfrankfurt am main", "FRA"], ["MYkuala lumpur", "KUL"], ["IRtehran", "IKA"], ["CNchengdu", "TFU"], ["COmedellin", "MDE"], ["GBbelfast", "BFS"], ["GBglasgow", "GLA"], ["BEbrussels", "BRU"], ["PLwarsaw", "WAW"], ["UAkyiv", "KBP"], ["NOoslo", "OSL"], ["AEabu dhabi", "AUH"], ["CAvancouver", "YVR"], ["MXmexico city", "MEX"], ["PApanama city", "PTY"], ["CRsan jose", "SJO"], ["THbangkok", "BKK"], ["INgoa", "GOI"], ["VEcaracas", "CCS"], ["KEnairobi", "NBO"], ["JOamman", "AMM"], ["LKcolombo", "CMB"], ["NAwindhoek", "WDH"], ["NCnoumea", "NOU"], ["NPpokhara", "PKR"], ["IDyogyakarta", "YIA"], ["MXlos cabos cabo san lucas", "SJD"], ["MXcabo san lucas", "SJD"], ["SVsan salvador", "SAL"], ["LRmonrovia", "ROB"], ["GYgeorgetown", "GEO"], ["SRparamaribo", "PBM"], ["EGcairo", "CAI"]]);
/** Airports whose town name in the data doesn't lead to the city they serve. */
const AIRPORT_CITY = { VVI: "Santa Cruz de la Sierra", UVF: "Soufrière", NGO: "Nagoya", RHO: "Ródos", JTR: "Firá", JMK: "Mykonos", HER: "Crete (Heraklion)", CHQ: "Chaniá", CFU: "Corfu", MAH: "Menorca (Mahón)", IBZ: "Ibiza", LPA: "Las Palmas de Gran Canaria", ACE: "Arrecife", FUE: "Puerto del Rosario", KEF: "Reykjavík", RKV: "Reykjavík", MQP: "Nelspruit", SZK: "Kruger National Park (Skukuza)", PLZ: "Port Elizabeth", FNC: "Funchal", PDL: "Ponta Delgada", TER: "Angra do Heroísmo", HOR: "Horta", DPS: "Denpasar", LOP: "Mataram", LBJ: "Labuan Bajo", LGK: "Langkawi", PEN: "George Town", USM: "Ko Samui", MLE: "Male", OGG: "Kahului", LIH: "Lihue", KOA: "Kailua-Kona", HNL: "Honolulu", SEZ: "Victoria", NOS: "Hell-Ville", SID: "Santa Maria", BVC: "Sal Rei", VXE: "Mindelo", RAI: "Praia", RUN: "Saint-Denis", DJE: "Djerba", GOI: "Goa", GOX: "Goa", PQC: "Phu Quoc", DLI: "Da Lat", CUN: "Cancún", SJD: "Cabo San Lucas", PPT: "Papeete", BOB: "Bora Bora", MOZ: "Moorea", NAN: "Nadi", ISG: "Ishigaki", OKA: "Naha", HIJ: "Hiroshima", KOJ: "Kagoshima", KMQ: "Kanazawa", CJU: "Jeju", AYQ: "Uluru (Yulara)", HTI: "Hamilton Island", ZQN: "Queenstown", KRK: "Kraków", BGO: "Bergen", TOS: "Tromsø", LYR: "Svalbard (Longyearbyen)", GRO: "Girona", REU: "Reus", FEN: "Fernando de Noronha", IPC: "Hanga Roa", CUR: "Willemstad", AUA: "Oranjestad", PUJ: "Punta Cana", MBJ: "Montego Bay", JRO: "Moshi", ARK: "Arusha", MRE: "Maasai Mara", SEU: "Serengeti", VFA: "Victoria Falls", LVI: "Livingstone", GDN: "Gdańsk", PRI: "Praslin", ASR: "Kayseri", NAV: "Nevşehir", GPS: "Puerto Ayora", SCY: "Puerto Baquerizo Moreno", ROT: "Rotorua", TIV: "Tivat", MCT: "Muscat", KTM: "Kathmandu", ULN: "Ulaanbaatar", UBN: "Ulaanbaatar", TFU: "Chengdu", CTU: "Chengdu", EFL: "Argostólion", GCN: "Grand Canyon", IGU: "Foz do Iguaçu", IGR: "Puerto Iguazú", BPS: "Porto Seguro", YQB: "Québec", IAO: "Siargao", MPH: "Boracay", CGN: "Köln", BSL: "Basel", MLH: "Basel", EAP: "Basel", KGI: "Kalgoorlie", WGA: "Wagga Wagga", LSY: "Lismore", MCY: "Sunshine Coast", MBD: "Mahikeng", PBZ: "Plettenberg Bay" };
/** Names for airports on islands whose main town few people know: English, Portuguese. */
const AIRPORT_NAME = {
  HID: ["Horn Island"], FLS: ["Flinders Island"], PIX: ["Pico (Azores)", "Pico (Açores)"], SJZ: ["São Jorge (Azores)", "São Jorge (Açores)"], FLW: ["Flores (Azores)", "Flores (Açores)"],
  GRW: ["Graciosa (Azores)", "Graciosa (Açores)"], SMA: ["Santa Maria (Azores)", "Santa Maria (Açores)"], CVU: ["Corvo (Azores)", "Corvo (Açores)"], PXO: ["Porto Santo (Madeira)"],
};
/** Airports with airline flights that the airport list misses (Plettenberg Bay: CemAir). */
const SCHEDULED_TOO = new Set(["PBZ"]);
/** Towns that got an airport code after orders could already hold their old one. */
const RECODED = new Set(["MBD", "MCY", "PBZ"]);

// Towns
const towns = new Map(cities.map((c) => [String(c.cityId), { id: String(c.cityId), name: clean(c.name), cc: c.country, admin: c.adminCode, lat: c.loc.coordinates[1], lon: c.loc.coordinates[0], pop: c.population, kind: c.featureCode, alts: [] }]));
const perCountry = {};
for (const t of towns.values()) if (t.pop >= 5000) perCountry[t.cc] = (perCountry[t.cc] ?? 0) + 1;
const favourites = lines("holiday-towns.txt").flatMap((l) => l.slice(3).split(",").map((n) => l.slice(0, 2) + fold(n)));
const wanted = new Set(favourites);
let list = [...towns.values()].filter((t) => {
  if (t.cc === "JP") t.name = t.name.replace(/-(shi|machi|chō|mura)$/, "").replace(/[āēīōū]/g, (c) => c.normalize("NFD")[0]);
  if (/PPL[XQWH]/.test(t.kind)) return false;
  return t.pop >= 5000 || /^PPL(C|A|A2)$/.test(t.kind) || t.cc === "PT" || t.cc === "ZA" || (t.pop >= 1000 && (perCountry[t.cc] ?? 0) < 100) || wanted.has(t.cc + fold(t.name));
});

// Hand-made entries replace the town of the same name next to them.
for (const l of lines("extra-places.txt")) {
  const [cc, name, lat, lon, ...alts] = l.split("|");
  const me = { id: `X${cc}${fold(name).replace(/ /g, "").toUpperCase().replace(/[^A-Z0-9]/g, "")}`, name, cc, lat: Number(lat), lon: Number(lon), pop: 1000, kind: "PPL", alts, extra: true };
  const names = new Set([name, ...alts, ...name.split(/[()]/)].map(fold).filter(Boolean));
  const same = list.filter((t) => t.cc === cc && names.has(fold(t.name)) && km(t, me) < 25);
  me.pop = Math.max(1000, ...same.map((t) => t.pop));
  me.admin = same[0]?.admin;
  me.alts.push(...same.map((t) => t.name));
  if (same.length) me.id = same.sort((a, b) => b.pop - a.pop)[0].id;
  list = list.filter((t) => !same.includes(t));
  list.push(me);
  wanted.add(cc + fold(name));
}
// One entry per name within 20 km.
const seen = new Map();
list = list.sort((a, b) => b.pop - a.pop).filter((t) => {
  const k = t.cc + fold(t.name), near = seen.get(k) ?? [];
  if (near.some((o) => km(o, t) < 20)) return false;
  seen.set(k, [...near, t]);
  return true;
});
const find = (cc, name) => seen.get(cc + fold(name))?.[0];

// Airports with scheduled flights
const csv = readFileSync(path.join(src, "airports.csv"), "utf8").split("\n").filter(Boolean).map((l) => {
  const out = []; let cell = "", quoted = false;
  for (const ch of l) { if (ch === '"') quoted = !quoted; else if (ch === "," && !quoted) { out.push(cell); cell = ""; } else cell += ch; }
  return [...out, cell];
});
const col = Object.fromEntries(csv[0].map((c, i) => [c, i]));
const SIZE = { large_airport: "L", medium_airport: "M", small_airport: "S", seaplane_base: "S" };
const airports = csv.slice(1).filter((r) => (r[col.scheduled_service] === "yes" || SCHEDULED_TOO.has(r[col.iata_code])) && /^[A-Z]{3}$/.test(r[col.iata_code]) && SIZE[r[col.type]])
  .map((r) => ({ code: r[col.iata_code], name: r[col.name], town: r[col.municipality], cc: r[col.iso_country], lat: Number(r[col.latitude_deg]), lon: Number(r[col.longitude_deg]), size: SIZE[r[col.type]] }));

const grid = new Map(), cell = (lat, lon) => `${Math.floor(lat)},${Math.floor(lon)}`;
for (const t of list) { const k = cell(t.lat, t.lon); grid.set(k, [...(grid.get(k) ?? []), t]); }
const around = (p, max) => { const out = []; for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) for (const t of grid.get(cell(p.lat + a, p.lon + b)) ?? []) { const d = km(p, t); if (d <= max) out.push([t, d]); } return out; };
const served = new Map(); // town -> its airports
const give = (t, a) => served.set(t, [...(served.get(t) ?? []), a]);
const byCode = new Map(airports.map((a) => [a.code, a]));
const taken = new Set();
for (const [code, [cc, name, all]] of Object.entries({ ...CURATED, ...METRO })) {
  const t = find(cc, name) ?? find(cc, "x");
  if (!t) throw new Error(`No town for ${code} ${name}`);
  t.code = code;
  const mine = (all ?? code).split(" ").concat(code).filter((c) => byCode.has(c));
  mine.forEach((c) => { if (!taken.has(c)) { taken.add(c); give(t, byCode.get(c)); } });
}
const lost = [];
for (const a of airports) {
  if (taken.has(a.code)) continue;
  const named = AIRPORT_CITY[a.code];
  let t = named && (find(a.cc, named) ?? list.find((x) => fold(x.name) === fold(named) && km(x, a) < 120));
  if (named && !t) lost.push(`${a.code} ${named}`);
  if (!t) {
    const town = ` ${fold(a.town)} `, title = ` ${fold(a.name)} `;
    const near = around(a, 90).filter(([c]) => c.cc === a.cc);
    const best = (l) => l.sort((x, y) => y[0].pop - x[0].pop)[0]?.[0];
    t = best(near.filter(([c]) => town.includes(` ${fold(c.name)} `))) ?? best(near.filter(([c]) => title.includes(` ${fold(c.name)} `)));
    t ??= best(near.filter(([c, d]) => d < 12 && c.pop >= 5000));
    // A big airport out of town belongs to the city people fly there for (Taoyuan is Taipei's).
    if (t && a.size === "L" && !wanted.has(t.cc + fold(t.name))) t = best(near.filter(([c, d]) => d < 45 && c.pop > 5 * t.pop && (c.kind === "PPLC" || c.pop > 300000 || wanted.has(c.cc + fold(c.name))))) ?? t;
    // An island or a small place with flights but no town in the data: the airport's own name.
    if (!t) { t = { id: `X${a.cc}${a.code}`, name: (a.town || a.name.replace(/\b(international|regional|domestic|municipal|airport|airstrip|airfield)\b/gi, "")).split(/[,/]/)[0].trim(), cc: a.cc, lat: a.lat, lon: a.lon, pop: 0, alts: [], kind: "AIRPORT" }; list.push(t); }
  }
  give(t, a);
}
const weight = { L: 1, M: 1.9, S: 5 };
for (const [t, all] of served) {
  all.sort((a, b) => weight[a.size] * (km(t, a) + 15) - weight[b.size] * (km(t, b) + 15));
  t.size = all.some((a) => a.size === "L") ? "L" : all.some((a) => a.size === "M") ? "M" : "S";
  t.airports = all;
}
// A small airfield next to a big airport isn't where visitors land (Cascais, near Lisbon).
const large = [...served].flatMap(([t, all]) => all.filter((a) => a.size === "L").map((a) => [t, a]));
for (const [t, all] of served) {
  if (t.code) continue;
  if (t.size !== "L" && large.some(([, a]) => a.cc === t.cc && km(t, a) < 50)) t.size = undefined;
  else {
    const main = PRIMARY.get(t.cc + fold(t.name));
    if (main && !all.some((a) => a.code === main)) lost.push(`${main} is not at ${t.name}`);
    t.code = all.find((a) => a.code === main)?.code ?? all[0].code;
  }
}
const gates = [...served.keys()].filter((t) => t.code && t.code !== "KYO");
const hubs = new Set([...Object.keys(CURATED), ...Object.keys(METRO)]);
const pull = (g, a) => (a.size === "L" ? (hubs.has(g.code) || g.kind === "PPLC" ? 0.8 : 1.5) : a.size === "M" ? 2.6 : 6);
const gateGrid = new Map();
for (const g of gates) for (const a of g.airports) { const k = cell(a.lat / 4, a.lon / 4); gateGrid.set(k, [...(gateGrid.get(k) ?? []), [g, a]]); }
const nearestGate = (t) => {
  let best, score = Infinity;
  for (const wide of [1, 3, 12]) {
    for (let a = -wide; a <= wide; a++) for (let b = -wide; b <= wide; b++) for (const [g, x] of gateGrid.get(cell(t.lat / 4 + a, t.lon / 4 + b)) ?? []) {
      const s = (km(t, x) + 15) * pull(g, x) * (x.cc === t.cc ? 1 : 2) * (t.land !== undefined && g.land !== t.land ? 2.5 : 1);
      if (s < score) { score = s; best = g; }
    }
    if (best) return best;
  }
};

// Which places can be reached from each other without crossing the sea
const need10 = need("world-atlas/land-10m.json");
const polys = feature(need10, need10.objects.land).features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates)).map((rings) => {
  const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]);
  const mm = (v) => v.reduce(([a, b], x) => [Math.min(a, x), Math.max(b, x)], [Infinity, -Infinity]);
  return { ring: rings[0], x: mm(xs), y: mm(ys) };
});
// Long coastlines are cut into bands of latitude, so each check only looks at nearby edges.
for (const p of polys) { p.bands = new Map(); p.ring.forEach((a, i) => { const b = p.ring[i + 1]; if (!b) return; for (let y = Math.floor(Math.min(a[1], b[1])); y <= Math.floor(Math.max(a[1], b[1])); y++) { if (!p.bands.has(y)) p.bands.set(y, []); p.bands.get(y).push([a, b]); } }); }
const landOf = (t) => {
  let best = -1, dist = 1;
  for (let i = 0; i < polys.length; i++) {
    const p = polys[i];
    if (t.lon < p.x[0] - 0.4 || t.lon > p.x[1] + 0.4 || t.lat < p.y[0] - 0.4 || t.lat > p.y[1] + 0.4) continue;
    let inside = false;
    for (const [a, b] of p.bands.get(Math.floor(t.lat)) ?? []) {
      if (a[1] > t.lat !== b[1] > t.lat && t.lon < ((b[0] - a[0]) * (t.lat - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      const d = Math.hypot(a[0] - t.lon, a[1] - t.lat);
      if (d < dist) { dist = d; best = i; }
    }
    if (inside) return i;
  }
  return best;
};
for (const t of list) t.land = landOf(t);
/** Joined by a bridge or a rail tunnel. */
const LINKS = ["JP:Tokyo JP:Fukuoka JP:Sapporo JP:Takamatsu JP:Matsuyama JP:Kochi JP:Tokushima", "FR:Paris GB:London", "DK:Copenhagen DK:Odense DK:Aarhus SE:Malmö SE:Stockholm DK:Aalborg", "SG:Singapore MY:Kuala_Lumpur MY:George_Town TH:Bangkok TH:Phuket MY:Johor_Bahru", "US:New_York_City US:Philadelphia US:Brooklyn US:Staten_Island US:Hempstead", "US:Key_West US:Miami US:Miami_Beach US:Marathon", "HK:Hong_Kong CN:Shenzhen MO:Macau CN:Zhuhai HK:Kowloon HK:Tuen_Mun", "IT:Venice IT:Mestre IT:Padova", "BH:Manama SA:Dammam", "AE:Abu_Dhabi AE:Dubai", "CN:Xiamen CN:Quanzhou", "CA:Montréal CA:Ottawa CA:Laval", "NG:Lagos NG:Ibadan", "IN:Mumbai IN:Pune", "NO:Tromsø NO:Narvik NO:Oslo NO:Ålesund NO:Lofoten NO:Svolvær NO:Bodø", "ES:Cadiz ES:Sevilla", "US:Galveston US:Houston", "KR:Busan KR:Seoul", "TR:Istanbul TR:Ankara", "PT:Lisbon PT:Faro ES:Madrid", "BR:Florianópolis BR:Curitiba BR:São_Luís BR:Teresina BR:Vitória", "CA:Charlottetown CA:Halifax CA:Sydney", "GR:Chalkída GR:Athens"];
const join = new Map(), top = (x) => { while (join.has(x)) x = join.get(x); return x; };
for (const group of LINKS) {
  const ids = group.split(" ").map((x) => find(x.slice(0, 2), x.slice(3).replace(/_/g, " "))).filter(Boolean).map((t) => top(t.land));
  for (const i of ids) if (top(i) !== top(ids[0])) join.set(top(i), top(ids[0]));
}
for (const t of list) t.land = top(t.land);
/** Islands too small for the coastline data. */
const ISLETS = ["IT:Capri", "IT:Anacapri", "TH:Koh Tao", "ID:Gili Trawangan", "GR:Koufonísia", "MZ:Santa Carolina"];
ISLETS.forEach((x, i) => { const t = find(x.slice(0, 2), x.slice(3)); if (t) t.land = x === "IT:Anacapri" ? 90000 : 90000 + i; });
for (const t of list) if (!t.code || t.code === "KYO") t.gateway = t.code === "KYO" ? find("JP", "Osaka") : nearestGate(t);

// Names
const pt = {};
const missing = [];
for (const l of lines("names.txt")) {
  const [head, en, p, ...more] = l.split("=");
  const cc = head.slice(0, 2), t = find(cc, head.slice(3));
  if (!t) { missing.push(head); continue; }
  t.alts.push(t.name, ...more);
  if (en) t.name = en;
  if (p) { t.pt = p; if (p !== t.name && !CURATED[t.code]) pt[t.name] = p; }
  t.known = true;
}
for (const t of list) {
  const [en, p = en] = AIRPORT_NAME[t.code] ?? [];
  if (!en) continue;
  t.alts.push(t.name);
  t.name = en;
  if (p !== en) t.pt = pt[en] = p;
}
const inWinter = new Map(), offset = (t) => {
  const zone = tz(t.lat, t.lon);
  if (!inWinter.has(zone)) {
    const at = (m) => { const d = new Date(Date.UTC(2027, m, 1, 12)); const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value])); return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - d) / 3600000; };
    inWinter.set(zone, Math.min(at(0), at(6)));
  }
  return inWinter.get(zone);
};
const sameName = {};
for (const t of list) { const k = t.cc + fold(t.name); sameName[k] = (sameName[k] ?? 0) + 1; }
const rank = new Map(lines("holiday-towns.txt").flatMap((l) => l.slice(3).split(",").map((n, i) => [l.slice(0, 2) + fold(n), i])));
const codes = new Set();
const rows = list.map((t) => {
  const mine = [t.name, ...t.alts].map((n) => t.cc + fold(n)).filter((k) => wanted.has(k) && (t.extra || (seen.get(k)?.[0] ?? t) === t)); // the biggest town of that name
  const favourite = mine.length > 0 || Boolean(CURATED[t.code]);
  const place = Math.min(Infinity, ...mine.map((k) => rank.get(k) ?? Infinity));
  const score = Math.round(Math.sqrt(t.pop) + ({ L: 400, M: 150, S: 40 }[t.size] ?? 0) + (favourite ? 1500 : 0) + (CURATED[t.code] ? 1000 : 0) + Math.max(0, 1000 - 50 * place) + (t.kind === "PPLC" ? 500 : 0));
  const code = t.code ?? (/^\d/.test(t.id) ? `G${t.id}` : t.id);
  if (codes.has(code)) throw new Error(`Two places with code ${code}: ${t.name}`);
  codes.add(code);
  const alts = [...new Set([...t.alts, t.pt, ...(t.pop && t.kind !== "AIRPORT" ? [] : t.airports ?? []).map((a) => a.town)].filter((n) => n && fold(n) && fold(n) !== fold(t.name)))];
  const region = sameName[t.cc + fold(t.name)] > 1 ? admin1[`${t.cc}.${t.admin}`] ?? "" : "";
  const others = (t.airports ?? []).map((a) => a.code).filter((c) => c !== code).concat(RECODED.has(code) && /^\d/.test(t.id) ? `G${t.id}` : []);
  const gate = t.gateway?.code ?? "";
  return [code, t.name, t.cc, region, t.lat.toFixed(2), t.lon.toFixed(2), offset(t), gate, t.size ?? "", t.land, score, others.join(","), alts.join(";")];
}).sort((a, b) => b[10] - a[10] || (a[0] < b[0] ? -1 : 1));

writeFileSync(path.join(root, "src/data/places.tsv"), `# Generated by scripts/places/build.mjs. Towns: GeoNames (CC BY 4.0). Airports: OurAirports.\n${rows.map((r) => r.join("\t")).join("\n")}\n`);
writeFileSync(path.join(root, "src/i18n/pt-cities.ts"), `/** Portuguese names of cities, where they differ. Generated by scripts/places/build.mjs from names.txt. */\nexport const PT_CITIES: Record<string, string> = {\n${Object.entries(pt).sort().map(([a, b]) => `  ${JSON.stringify(a)}: ${JSON.stringify(b)},`).join("\n")}\n};\n`);
const have = new Set(list.flatMap((t) => [t.name, ...t.alts].map((n) => t.cc + fold(n))));
console.log(JSON.stringify({ places: rows.length, countries: new Set(rows.map((r) => r[2])).size, airports: airports.length, unmatchedNames: missing, unmatchedAirports: lost, missingFavourites: favourites.filter((f) => !have.has(f)) }, null, 1));
