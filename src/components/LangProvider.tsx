"use client";

import { createContext, useContext, type ReactNode } from "react";
import { translatorFor, type Lang, type Messages } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; messages?: Messages }>({ lang: "en" });

/** Gives forms and buttons their texts. The Portuguese ones are only sent with Portuguese pages. */
export default function LangProvider({ lang, messages, children }: { lang: Lang; messages?: Messages; children: ReactNode }) {
  return <Ctx.Provider value={{ lang, messages }}>{children}</Ctx.Provider>;
}

/** Outside a provider (the admin area) everything is in English. */
export function useLang() {
  const { lang, messages } = useContext(Ctx);
  return { lang, t: translatorFor(messages) };
}
