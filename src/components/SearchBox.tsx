"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface SearchOption { key: string; title: string; detail?: string; note?: string }

/** A box that searches a list as you type. What is on the list, and how it is found, is up to the picker using it. */
export default function SearchBox({ id, label, listLabel, shown, placeholder, typed, onTyped, options, ready = true, status, autoOpen, onPick }: {
  id?: string;
  label?: string; // when there is no visible <label>
  listLabel: string;
  shown: string; // the name of what is chosen now, or "" for nothing
  placeholder: string;
  typed: string | null; // null: not searching
  onTyped: (typed: string | null) => void;
  options: SearchOption[];
  ready?: boolean; // whether the options belong to what is typed now
  status?: string; // shown above the list
  autoOpen?: boolean;
  onPick: (key: string) => void;
}) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState<{ options: string; i: number }>({ options: "", i: 0 });
  const open = typed !== null;
  // A new list starts at its first option again.
  const signature = `${options.length} ${options[0]?.key} ${options.at(-1)?.key}`;
  const active = at.options === signature ? at.i : 0;
  const setActive = (i: number) => setAt({ options: signature, i });

  useEffect(() => { if (autoOpen) input.current?.focus(); }, [autoOpen]);
  useEffect(() => { if (list.current) list.current.scrollTop = 0; }, [signature]);

  function pick(key: string) {
    onTyped(null);
    onPick(key);
  }
  function move(to: number) {
    const i = Math.max(0, Math.min(options.length - 1, to));
    setActive(i);
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) onTyped(""); else move(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault(); // choose from the list, don't send the form
      if (ready && options[active]) pick(options[active].key);
    } else if (e.key === "Escape") onTyped(null);
  }

  return (
    <div className="relative min-w-0 flex-1">
      {/* 16px on phones, or iPhones zoom in on the box */}
      <input ref={input} id={id} aria-label={label} className="input text-base sm:text-sm" type="text" role="combobox" required
        aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={open && shown ? shown : placeholder}
        value={typed ?? shown} onFocus={() => onTyped("")} onClick={() => { if (!open) onTyped(""); }} onBlur={() => onTyped(null)}
        onChange={(e) => onTyped(e.target.value)} onKeyDown={onKey} />
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-full min-w-64 rounded-lg border border-slate-300 bg-white shadow-lg" onMouseDown={(e) => e.preventDefault() /* keeps the box in focus */}>
          {status && <p role="status" className="px-3 py-2 text-sm text-slate-600">{status}</p>}
          <ul ref={list} id={listId} role="listbox" aria-label={label ?? listLabel} className="max-h-64 overflow-y-auto overscroll-contain">
            {options.map((o, i) => (
              <li key={o.key} id={`${listId}-${i}`} role="option" aria-selected={i === active} onClick={() => pick(o.key)} onMouseMove={() => setActive(i)}
                className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-brand-mist" : ""}`}>
                <span className="font-semibold">{o.title}</span>{o.detail && <span className="text-slate-600"> {o.detail}</span>}
                {o.note && <span className="block text-xs text-slate-600">{o.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
