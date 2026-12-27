"use client";

import { useState } from "react";
import type { CountryTrip } from "@/lib/places";
import { COUNTRY_ALIASES, simplify } from "@/lib/simplify";
import { useLang } from "./LangProvider";
import SearchBox from "./SearchBox";

/** A country box: the whole list from A to Z, which gets shorter as you type. */
export default function CountryPicker({ id, value, countries, onPick }: { id: string; value: string; countries: CountryTrip[]; onPick: (code: string) => void }) {
  const { t } = useLang();
  const [typed, setTyped] = useState<string | null>(null);
  const q = simplify(typed ?? "");
  // Names that start with what was typed, then those with a later word that does.
  const found = countries.map((c) => ({ c, names: [simplify(c.name), ...(COUNTRY_ALIASES[c.code] ?? [])] }));
  const first = found.filter(({ names }) => names.some((n) => n.startsWith(q)));
  const later = found.filter((x) => !first.includes(x) && x.names.some((n) => n.includes(` ${q}`)));
  const options = typed === null ? [] : [...first, ...later].map(({ c }) => ({ key: c.code, title: c.name }));
  const status = typed === null ? "" : !options.length ? t("No country found. Check the spelling.") : q ? "" : t("Type a name, or scroll through all {n} countries and territories.", { n: countries.length });
  return (
    <SearchBox id={id} listLabel={t("Country")} shown={countries.find((c) => c.code === value)?.name ?? ""} placeholder={t("Type a country")}
      typed={typed} onTyped={setTyped} status={status} options={options} onPick={onPick} />
  );
}
