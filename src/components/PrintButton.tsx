"use client";

import { useLang } from "./LangProvider";

export default function PrintButton() {
  const { t } = useLang();
  return <button type="button" className="btn-ghost" onClick={() => window.print()}>{t("Print or save as PDF")}</button>;
}
