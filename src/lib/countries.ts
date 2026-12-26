import { HTML_LANG, type Lang } from "./i18n";

/** ISO country codes. Names come from the platform, so there is no list of names to maintain. */
const CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(" ");

const names = { en: new Intl.DisplayNames(HTML_LANG.en, { type: "region" }), pt: new Intl.DisplayNames(HTML_LANG.pt, { type: "region" }), br: new Intl.DisplayNames(HTML_LANG.br, { type: "region" }) };
export const isCountry = (code: string) => CODES.includes(code);
export const countryName = (code?: string, lang: Lang = "en") => (code && isCountry(code) ? names[lang].of(code) ?? code : code || "Unknown");
const listFor = (lang: Lang) => CODES.map((code) => ({ code, name: countryName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, HTML_LANG[lang]));
export const COUNTRIES = { en: listFor("en"), pt: listFor("pt"), br: listFor("br") };

/** EU countries for VAT. Monaco counts as France. */
const EU = new Set("AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MC MT NL PL PT RO SE SI SK".split(" "));
export const inEu = (code: string) => EU.has(code);
