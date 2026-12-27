/** "São Tomé" -> "sao tome", so that people can type without accents. */
export const simplify = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[øðđłßæœı]/g, (c) => ({ ø: "o", ð: "d", đ: "d", ł: "l", ß: "ss", æ: "ae", œ: "oe", ı: "i" })[c]!)
    .replace(/['’`ʻ‘]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** What else people type for a country, simplified. */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ["uk", "england", "inglaterra", "scotland", "escocia", "great britain"], US: ["usa", "eua", "america"], AE: ["uae"], NL: ["holland", "holanda"],
  TR: ["turkey"], CZ: ["czech republic", "republica checa"],
};
