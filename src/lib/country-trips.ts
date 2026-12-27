/**
 * "A whole country" trips: every country and territory we have places for, each with the cities
 * we suggest (server only). The form gets the list from the page, in the visitor's language.
 */
import { countryName, isCountry } from "./countries";
import { HTML_LANG, type Lang } from "./i18n";
import { suggestStops, type CountryTrip, type RouteCity } from "./places";
import { countriesWithPlaces, findPlace, placeChoice, placeIn } from "./world";

/**
 * Up to three cities per country, in visiting order. Trips of 5 to 8 nights use the first two and shorter
 * ones the first, so start with a city that has a good airport. The longest stay is in the first city, or
 * in the one marked *. A city marked ~ is a stop on the way: nobody flies home from it, because its airport
 * is small or in another country, so a shorter trip skips it. Countries left out here get their best-known town. Our own suggestions, to improve
 * at any time: names as in src/data/places.tsv, or another name listed there.
 */
const ROUTES = `
JP Tokyo, Kyoto, Osaka
IT Rome, Florence, Venice
ES Madrid, Barcelona
FR Paris, Nice
TH Bangkok, Chiang Mai, Phuket
PT Lisbon, Porto, Faro
ZA Johannesburg, Durban, Cape Town
BR Rio de Janeiro, São Paulo
PE Lima, Cusco*, Arequipa
AR Buenos Aires, Puerto Iguazú, El Calafate
CL Santiago, San Pedro de Atacama, Puerto Natales
CO Bogotá, Cartagena, Medellín
EC Quito, Puerto Ayora*, Guayaquil
BO La Paz, Uyuni~, Santa Cruz de la Sierra
UY Montevideo, Colonia del Sacramento~, Punta del Este
PY Asunción, Ciudad del Este
VE Caracas
SR Paramaribo
GF Cayenne
MX Mexico City, Oaxaca, Cancún
GT Guatemala City, Antigua Guatemala*, Flores
BZ Belize City, San Pedro*~, San Ignacio
CR San José, La Fortuna*~, Tamarindo
PA Panamá, Bocas del Toro~, Boquete
NI Managua, Granada*, León
HN Roatán, Copán Ruinas
SV San Salvador, Santa Ana
CU Havana, Trinidad~, Varadero
DO Santo Domingo, Punta Cana*, Puerto Plata
JM Montego Bay, Ocho Rios, Kingston
BS Nassau, George Town
LC Castries, Soufrière
US New York, Las Vegas, San Francisco
CA Toronto, Banff, Vancouver
GL Nuuk, Ilulissat
GB London, York~, Edinburgh
IE Dublin, Galway, Cork
DE Berlin, Hamburg, Munich
AT Vienna, Salzburg, Innsbruck
CH Zürich, Luzern, Geneva
NL Amsterdam, Utrecht, Rotterdam
BE Brussels, Brugge~, Gent
CZ Prague, Český Krumlov~, Brno
PL Warsaw, Kraków*, Gdańsk
HU Budapest, Eger
SK Bratislava, Košice
SI Ljubljana, Bled, Piran
HR Dubrovnik, Split, Zagreb
BA Sarajevo, Mostar
RS Belgrade, Novi Sad
ME Podgorica, Kotor*, Budva
AL Tirana, Berat, Vlorë
MK Skopje, Ohrid
XK Pristina, Prizren
GR Athens, Santorini (Fira), Crete (Heraklion)
CY Larnaca, Paphos
MT Valletta, Victoria
TR Istanbul, Göreme, Antalya
BG Sofia, Plovdiv, Varna
RO Bucharest, Braşov, Cluj-Napoca
MD Chisinau
UA Kyiv, Lviv
RU Moscow, St Petersburg
BY Minsk, Brest
DK Copenhagen, Odense~, Aarhus
SE Stockholm, Göteborg, Malmö
NO Oslo, Bergen, Tromsø
FI Helsinki, Rovaniemi, Turku
IS Reykjavík, Akureyri~, Vík
EE Tallinn, Tartu
LV Riga, Jūrmala
LT Vilnius, Kaunas, Klaipėda
GE Tbilisi, Kutaisi, Batumi
AM Yerevan
AZ Baku
MA Marrakesh, Fès, Casablanca
TN Tunis, Sousse, Djerba
DZ Algiers, Constantine, Oran
EG Cairo, Luxor, Hurghada
SD Khartoum, Port Sudan
KE Nairobi, Narok, Mombasa
TZ Arusha, Zanzibar, Dar es Salaam
UG Entebbe, Kabale~, Jinja
RW Kigali, Ruhengeri
ET Addis Ababa, Lalibela, Gondar
DJ Djibouti
NA Windhoek, Sossusvlei, Swakopmund
BW Maun, Kasane, Gaborone
ZW Harare, Victoria Falls*, Bulawayo
ZM Lusaka, Livingstone*
MZ Maputo, Tofo, Vilankulo
MG Antananarivo, Morondava~, Hell-Ville
MW Lilongwe, Mangochi, Blantyre
AO Luanda, Benguela, Lubango
LS Maseru
SZ Mbabane
SC Victoria, Praslin, La Digue
MU Mauritius, Port Mathurin
CV Praia, Mindelo, Santa Maria
ST São Tomé, Santo António
GH Accra, Cape Coast, Kumasi
CI Abidjan, Yamoussoukro
BJ Cotonou
TG Lomé, Kpalimé
SN Dakar, Saint-Louis
GM Serekunda
NG Lagos, Abuja
CM Douala, Yaoundé
GA Libreville
CG Brazzaville, Pointe-Noire
CD Kinshasa, Lubumbashi
KM Moroni, Moutsamoudou
AE Dubai, Abu Dhabi, Ras Al Khaimah
QA Doha
BH Manama
KW Kuwait City
OM Muscat, Nizwa, Salalah
SA Riyadh, AlUla, Jeddah
JO Amman, Petra, Aqaba
IL Tel Aviv, Jerusalem, Eilat
LB Beirut
PS Bethlehem
IQ Baghdad, Erbil
IR Tehran, Isfahan, Shiraz
SY Damascus, Aleppo
UZ Tashkent, Samarkand, Bukhara
KZ Almaty, Astana
KG Bishkek, Karakol~, Osh
TJ Dushanbe, Khujand
TM Ashgabat, Daşoguz
MN Ulaanbaatar
IN Delhi, Agra~, Jaipur
PK Islamabad, Lahore, Karachi
NP Kathmandu, Pokhara
BT Paro, Thimphu
BD Dhaka, Sylhet, Cox's Bāzār
LK Colombo, Kandy~, Sigiriya
MV Male, Maafushi*
CN Beijing, Xi’an, Shanghai
TW Taipei, Tainan~, Kaohsiung
KR Seoul, Gyeongju, Busan
KP Pyongyang
VN Hanoi, Hoi An, Ho Chi Minh City
KH Siem Reap, Phnom Penh, Sihanoukville
LA Vientiane, Vang Vieng, Luang Prabang*
MM Yangon, Bagan~, Mandalay
MY Kuala Lumpur, George Town, Langkawi
ID Ubud, Yogyakarta, Jakarta
PH Manila, El Nido*~, Cebu City
BN Bandar Seri Begawan
TL Dili
AU Sydney, Melbourne, Cairns
NZ Auckland, Rotorua, Queenstown
FJ Nadi, Suva
PF Papeete, Moorea, Bora Bora
VU Port-Vila
WS Apia
TO Nuku‘alofa, Vava'u Island
CK Avarua
PG Port Moresby, Mount Hagen
FM Kolonia, Weno
SH Jamestown
BM Hamilton
VI Charlotte Amalie, Saint Croix
TC Providenciales
KY George Town
SX Philipsburg
JE Saint Helier
AX Mariehamn
`;

let routes: Map<string, RouteCity[]> | undefined;
function allRoutes(): Map<string, RouteCity[]> {
  if (routes) return routes;
  const written = new Map(ROUTES.trim().split("\n").map((l) => [l.slice(0, 2), l.slice(3).split(", ")]));
  return (routes = new Map(countriesWithPlaces().filter(isCountry).map((country) => {
    const cities = written.get(country)?.map((name) => {
      const place = placeIn(country, name.replace(/[*~]/g, ""));
      if (!place) throw new Error(`No place called ${name} in ${country}`);
      return { place, marks: name };
    }) ?? [{ place: placeIn(country)!, marks: "" }];
    return [country, cities.map(({ place, marks }) => ({
      code: place.code, airport: place.airportCode ?? place.code, ...(marks.includes("*") ? { longest: true } : {}), ...(marks.includes("~") ? { onTheWay: true } : {}),
    }))];
  })));
}

/** The cities and nights we suggest for a country, from server code. */
export const suggestedStops = (country: string, days: number, origin: string) => suggestStops(allRoutes().get(country) ?? [], days, findPlace(origin)?.code);

/** Every country to choose from, A to Z in the visitor's language. */
export function countryTrips(lang: Lang): CountryTrip[] {
  return [...allRoutes()].map(([code, cities]) => ({ code, name: countryName(code, lang), cities: cities.map((c) => ({ ...c, name: placeChoice(c.code, lang)!.name })) }))
    .sort((a, b) => a.name.localeCompare(b.name, HTML_LANG[lang]));
}
