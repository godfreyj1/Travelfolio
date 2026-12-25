/** The sentence customers tick at checkout to start straight away. The form shows it and the order keeps it, so both use this one text. */
import type { Translate } from "./i18n";
import type { Tier } from "./types";

/** Before the link, the link's words, and after it. */
export const startNowWords = (tier: Tier, t: Translate): [string, string, string] => [
  t("Please start straight away. I understand that I lose my"),
  t("14-day right to cancel"),
  tier === "assisted" ? t("once my guided booking is finished.") : t("once my Blueprint has been delivered."),
];
