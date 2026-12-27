"use client";

import { useEffect, useState } from "react";
import type { PlaceChoice } from "@/lib/places";
import { useLang } from "./LangProvider";
import SearchBox from "./SearchBox";

/** A city box that searches the worldwide list as you type, by city, country or airport code. */
export default function PlacePicker({ id, label, shown, near, start, exclude, autoOpen, onPick }: {
  id?: string;
  label?: string; // when there is no visible <label>
  shown: string; // the name of the place now chosen, or "" for none
  near?: string; // country whose places to suggest before anything is typed
  start?: boolean; // only cities a trip can start from
  exclude?: string; // code of a place that makes no sense here
  autoOpen?: boolean;
  onPick: (p: PlaceChoice) => void;
}) {
  const { lang, t } = useLang();
  const [typed, setTyped] = useState<string | null>(null); // null: not searching
  const [answer, setAnswer] = useState<{ key: string; places: PlaceChoice[] | null }>({ key: "", places: [] }); // null: the search failed
  const open = typed !== null;
  const key = open ? new URLSearchParams({ lang, q: typed.trim(), ...(near && !typed.trim() ? { near } : {}), ...(start ? { start: "1" } : {}) }).toString() : "";

  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const r = await fetch(`/api/places?${key}`, { signal: stop.signal });
        if (!r.ok) throw new Error();
        setAnswer({ key, places: await r.json() });
      } catch {
        if (!stop.signal.aborted) setAnswer({ key, places: null });
      }
    }, 150);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [key]);

  // Earlier results stay up while the next ones load, so the list doesn't flicker.
  const places = open ? (answer.places ?? []).filter((p) => p.code !== exclude) : [];
  const ready = answer.key === key;
  const note = ready && !answer.places ? t("We couldn't load the cities. Check your connection and try again.") : ready && !places.length ? t(start ? "Trips start in Portugal, South Africa, Australia or Brazil for now. Try the nearest larger town there." : "No place found. Try the nearest larger town, or the country.") : !places.length ? t("Searching…") : "";

  return (
    <SearchBox id={id} label={label} listLabel={t("City")} shown={shown} placeholder={t("Type a city or country")} typed={typed} onTyped={setTyped} ready={ready} status={note} autoOpen={autoOpen}
      options={places.map((p) => ({ key: p.code, title: p.name, detail: `${start ? `(${p.code}) ` : ""}${p.where}`, note: p.nearestTo && t("Nearest airport for {city}", { city: p.nearestTo }) }))}
      onPick={(code) => onPick(places.find((p) => p.code === code)!)} />
  );
}
