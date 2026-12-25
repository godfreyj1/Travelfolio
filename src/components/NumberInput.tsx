"use client";

import { useState, type ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange"> & { value: number; onValue: (n: number) => void };

/** A number box that can be emptied while typing and never shows a leading zero. Left empty, it goes back to the last number. */
export default function NumberInput({ value, onValue, ...rest }: Props) {
  const [typed, setTyped] = useState<string | null>(null); // null: not being edited
  return (
    <input required {...rest} type="number" value={typed ?? String(value)} onBlur={() => setTyped(null)}
      onChange={(e) => {
        const text = e.target.value.replace(/^0+(?=\d)/, "");
        setTyped(text);
        if (text) onValue(Number(text));
      }} />
  );
}
