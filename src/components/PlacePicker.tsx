"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PlaceChoice } from "@/lib/places";
import { useLang } from "./LangProvider";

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
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [typed, setTyped] = useState<string | null>(null); // null: not searching
  const [answer, setAnswer] = useState<{ key: string; places: PlaceChoice[] | null }>({ key: "", places: [] }); // null: the search failed
  const [active, setActive] = useState(0);
  const open = typed !== null;
  const key = open ? new URLSearchParams({ lang, q: typed.trim(), ...(near && !typed.trim() ? { near } : {}), ...(start ? { start: "1" } : {}) }).toString() : "";

  useEffect(() => { if (autoOpen) input.current?.focus(); }, [autoOpen]);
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
      setActive(0);
    }, 150);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [key]);

  // Earlier results stay up while the next ones load, so the list doesn't flicker.
  const places = open ? (answer.places ?? []).filter((p) => p.code !== exclude) : [];
  const ready = answer.key === key;
  const note = ready && !answer.places ? t("We couldn't load the cities. Check your connection and try again.") : ready && !places.length ? t(start ? "Trips start in Portugal, South Africa, Australia or Brazil for now. Try the nearest larger town there." : "No place found. Try the nearest larger town, or the country.") : !places.length ? t("Searching…") : "";

  function pick(p: PlaceChoice) {
    setTyped(null);
    onPick(p);
  }
  function move(to: number) {
    const i = Math.max(0, Math.min(places.length - 1, to));
    setActive(i);
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setTyped(""); else move(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault(); // choose the city, don't send the form
      if (ready && places[active]) pick(places[active]);
    } else if (e.key === "Escape") setTyped(null);
  }

  return (
    <div className="relative min-w-0 flex-1">
      {/* 16px on phones, or iPhones zoom in on the box */}
      <input ref={input} id={id} aria-label={label} className="input text-base sm:text-sm" type="text" role="combobox" required
        aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open && places[active] ? `${listId}-${active}` : undefined}
        autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={open && shown ? shown : t("Type a city or country")}
        value={typed ?? shown} onFocus={() => setTyped("")} onClick={() => { if (!open) setTyped(""); }} onBlur={() => setTyped(null)}
        onChange={(e) => setTyped(e.target.value)} onKeyDown={onKey} />
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-full min-w-64 rounded-lg border border-slate-300 bg-white shadow-lg" onMouseDown={(e) => e.preventDefault() /* keeps the box in focus */}>
          {note && <p role="status" className="px-3 py-2 text-sm text-slate-600">{note}</p>}
          <ul ref={list} id={listId} role="listbox" aria-label={label ?? t("City")} className="max-h-64 overflow-y-auto overscroll-contain">
            {places.map((p, i) => (
              <li key={p.code} id={`${listId}-${i}`} role="option" aria-selected={i === active} onClick={() => pick(p)} onMouseMove={() => setActive(i)}
                className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-brand-mist" : ""}`}>
                <span className="font-semibold">{p.name}</span> <span className="text-slate-600">{start ? `(${p.code}) ` : ""}{p.where}</span>
                {p.nearestTo && <span className="block text-xs text-slate-600">{t("Nearest airport for {city}", { city: p.nearestTo })}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
