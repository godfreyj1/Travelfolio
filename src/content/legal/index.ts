import type { Lang } from "@/lib/i18n";
import { br } from "./br";
import { en } from "./en";
import { pt } from "./pt";
import type { LegalTexts } from "./types";

export const LEGAL: Record<Lang, LegalTexts> = { en, pt, br };
export * from "./types";
