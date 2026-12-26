/** Checks the plans a colleague saves by hand on an order. */
import { z } from "zod";

const web = z.string().regex(/^(https?:\/\/|$)/i).nullish();
const line = z.looseObject({ label: z.string(), amount: z.number(), url: web });
const linked = z.looseObject({ bookingUrl: web });
const Plans = z.array(z.looseObject({
  key: z.string(), total: z.number(), lines: z.array(line), flight: z.looseObject({ legs: z.array(z.unknown()).min(1) }),
  hotels: z.array(linked).min(1), hops: z.array(linked).optional(), activities: z.array(linked).optional(), transfer: linked,
}));
/** Customers open these links and see these amounts, so a slip or a misused account can't save just anything. */
export const plansOk = (x: unknown) => Plans.safeParse(x).success;
