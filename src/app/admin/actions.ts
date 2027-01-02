"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { currentStaff, requireCan } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { confirmPayment, attemptsOf, refreshRefund, refundPayment, setRefund } from "@/lib/billing";
import { CURRENCIES, fmtExact } from "@/lib/currency";
import { changeVat, closeRequest, saveNumbers } from "@/lib/invoicing";
import { giveBack, logCall, OUTCOMES, takeCall } from "@/lib/calls";
import { eraseCustomer } from "@/lib/customers";
import { releaseAt } from "@/lib/deliver";
import { isHeld, needsConfirmation } from "@/lib/order-mail";
import { draftOrder } from "@/lib/pipeline";
import { sendMail } from "@/lib/mail";
import { confirmNotBooked, finishFlight, type FlightBooking } from "@/lib/flight-booking";
import { isCountry } from "@/lib/countries";
import { allowAgain, sendWaiting, setupProblem } from "@/lib/primavera";
import { connectionProblem } from "@/lib/primavera-client";
import { changeSettings, getSettings } from "@/lib/settings";
import { addStaff, can, changeStaff, checkPassword, listStaff, MIN_PASSWORD, OWNER, ROLES, type Role } from "@/lib/staff";
import { getOrder, newId, updateOrder } from "@/lib/store";
import { TREATMENT } from "@/lib/vat";

export interface Result { ok?: string; error?: string }

/** Turns thrown errors into a message for the form. */
async function attempt(fn: () => Promise<string>): Promise<Result> {
  try {
    return { ok: await fn() };
  } catch (e) {
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Check the form." };
    return { error: (e as Error).message };
  }
}

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const role = z.enum(Object.keys(ROLES) as [Role, ...Role[]], "Choose a role");
const password = z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters for the password`).max(200);
const money = (what: string) => z.string().regex(/^\d{1,8}([.,]\d{1,2})?$/, `${what}: enter an amount such as 490 or 29.50`).transform((s) => Number(s.replace(",", ".")));
const market = z.enum(CURRENCIES, "Choose a market");

// ---- Orders ----

export async function assignOrder(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("review");
    const id = text(f, "orderId");
    const to = text(f, "staffId");
    const person = to === OWNER.id ? OWNER : (await listStaff()).find((s) => s.id === to && s.active && can(s, "review"));
    if (to && !person) throw new Error("Choose someone who can review orders.");
    await updateOrder(id, { assignedTo: to || undefined });
    await audit(who, person ? `Assigned to ${person.name}` : "Unassigned", id);
    return person ? `Assigned to ${person.name}.` : "Unassigned.";
  });
}

export async function markEmailSent(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("review");
    const id = text(f, "orderId");
    await updateOrder(id, { emailSentAt: new Date().toISOString() });
    await audit(who, "Marked the customer's email copy as sent", id);
    return "Marked as sent.";
  });
}

/** For when our mail server can't reach the customer: staff send the confirmation themselves, and the held Blueprint opens. */
export async function markConfirmationSent(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("review");
    const id = text(f, "orderId");
    if (f.get("sure") !== "on") throw new Error("Tick the box to confirm.");
    const at = new Date().toISOString();
    let marked = false;
    await updateOrder(id, (o) => { marked = isHeld(o) && needsConfirmation(o); return marked ? { confirmationSentAt: at, ...releaseAt(o, at) } : {}; });
    if (!marked) throw new Error("This order isn't waiting for its confirmation.");
    await audit(who, "Sent the purchase confirmation by hand, which delivered the Blueprint", id);
    return "Marked as sent. The customer can open the Blueprint.";
  });
}

export async function buildDraft(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("review");
    const id = text(f, "orderId");
    const o = await getOrder(id);
    if (!o || o.status !== "paid") throw new Error("This order isn't waiting for a draft.");
    await draftOrder(id);
    await audit(who, "Built the draft by hand", id);
    return "Draft built.";
  });
}

export async function sendTestMail(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const to = z.string().email("Enter an email address").parse(text(f, "to"));
    await sendMail(to, { subject: "Test from Travelfolio", blocks: ["This is a test. Emails from Travelfolio work."] }, "en")
      .catch((e: Error) => { throw new Error(`The mail server said: ${e.message}`); });
    await audit(who, "Sent a test email");
    return "The mail server accepted it. Check that it arrives, and not as spam.";
  });
}

// ---- Billing ----

/** Asks the processor about every checkout on an order, for when a payment notice never arrived. */
export async function checkPayments(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const id = text(f, "orderId");
    const o = await getOrder(id);
    if (!o) throw new Error("Order not found.");
    let paid = 0;
    let problem = "";
    for (const a of attemptsOf(o).filter((x) => x.processor !== "mock")) {
      try {
        const r = await confirmPayment(id, a.ref);
        if (r.paid) paid += 1;
      } catch (e) {
        problem = (e as Error).message; // e.g. a checkout that was opened but never used
      }
    }
    await audit(who, `Checked payments with the processor: ${paid} confirmed`, id);
    if (paid) return `${paid} payment${paid > 1 ? "s" : ""} confirmed.${o.status === "awaiting_payment" ? " Now build the draft." : ""}`;
    return `No payment found for this order.${problem ? ` The processor said: ${problem}` : ""}`;
  });
}

const flightNow = (b: FlightBooking | null) => {
  if (!b) throw new Error("That booking no longer exists.");
  if (b.status === "unsure") return "Duffel doesn't show an order yet. It can take hours to appear.";
  if (b.money === "held") throw new Error(b.problem ?? "The card is still held. Try again in a few minutes.");
  return b.status === "booked" ? "It is booked, and the card is charged." : "It isn't booked, and the card is released.";
};

/** Looks up a flight booking again, and charges or releases the card if that is still to do. */
export async function finishFlightNow(f: FormData): Promise<Result> {
  return attempt(async () => {
    await requireCan("billing");
    return flightNow(await finishFlight(text(f, "key")));
  });
}

export async function flightNotBooked(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    if (text(f, "looked") !== "yes") throw new Error("Look in the Duffel dashboard first, then tick the box.");
    const b = await confirmNotBooked(text(f, "key"));
    await audit(who, `Said that flights ${b?.ref} weren't booked`, b?.orderId);
    return flightNow(b);
  });
}

export async function refund(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const amount = money("Refund").parse(text(f, "amount"));
    const reason = z.string().min(3, "Give a reason for the refund").max(200).parse(text(f, "reason"));
    if (f.get("sure") !== "on") throw new Error("Tick the box to confirm.");
    const r = await refundPayment(text(f, "orderId"), text(f, "paymentRef"), amount, reason, who, f.get("how") === "manual");
    const shown = fmtExact(r.amount, r.currency);
    if (r.status === "failed") throw new Error(`The refund was refused, and no money moved. ${r.error ?? ""}`);
    if (r.status === "check") throw new Error(`We don't know if the ${shown} refund went through. Look it up in the payment company's dashboard, then mark it below. ${r.error ?? ""}`);
    return r.status === "processed" ? `Refund of ${shown} recorded.` : `Refund of ${shown} accepted. It shows as pending until the payment company finishes it.`;
  });
}

export async function updateRefund(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const orderId = text(f, "orderId");
    const id = text(f, "refundId");
    const to = text(f, "to");
    if (to === "refresh") {
      const r = await refreshRefund(orderId, id);
      return `Status: ${r?.status ?? "unknown"}.`;
    }
    const status = z.enum(["processed", "failed"]).parse(to);
    const current = (await getOrder(orderId))?.refunds?.find((r) => r.id === id);
    if (!current || current.status === "processed" || current.status === "failed") throw new Error("This refund is already settled.");
    await setRefund(orderId, id, { status });
    await audit(who, `Marked a refund of ${current.amount} ${current.currency} as ${status}`, orderId);
    return `Marked as ${status}.`;
  });
}

export async function saveInvoiceNumber(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const id = text(f, "id");
    const number = z.string().min(1, "Enter the number").max(60).parse(text(f, "number"));
    const [r] = await saveNumbers([{ id, number }]);
    if (r.error) throw new Error(r.error);
    await audit(who, `Saved number ${number} for ${id}`, r.orderId);
    return `Saved ${number}.`;
  });
}

export async function sendToPrimavera(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const live = text(f, "live") === "1";
    const { sent, problems } = await sendWaiting(live);
    await audit(who, `Sent ${live ? "finished days" : "one test payment"} to Primavera: ${sent} made, ${problems} not`);
    return `${sent} made in Primavera${problems ? `, ${problems} need a look below` : ""}.`;
  });
}

export async function sendAgain(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const id = text(f, "id");
    await allowAgain(id);
    await audit(who, `Checked that ${id} isn't in Primavera, so it can be sent again`);
    return "It goes out with the next run.";
  });
}

export async function settleInvoiceRequest(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const id = text(f, "orderId");
    const status = z.enum(["sent", "declined"]).parse(text(f, "to"));
    await closeRequest(id, status);
    await audit(who, status === "sent" ? "Marked the customer's invoice as sent" : "Declined an invoice request", id);
    return status === "sent" ? "Marked as sent." : "Declined. Email the customer to explain why.";
  });
}

// ---- Assisted bookings ----

export async function claimCall(f: FormData): Promise<Result> {
  const ref = text(f, "ref");
  const r = await attempt(async () => {
    const who = await requireCan("calls");
    await audit(who, "Took this assisted booking", await takeCall(ref, who));
    return "Taken.";
  });
  if (r.ok) redirect(`/admin/calls/${encodeURIComponent(ref)}`);
  return r;
}

export async function returnCall(f: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const who = await requireCan("calls");
    await audit(who, "Gave back this assisted booking", await giveBack(text(f, "ref"), who));
    return "Given back.";
  });
  if (r.ok) redirect("/admin/calls");
  return r;
}

export async function recordCall(f: FormData): Promise<Result> {
  let done = false;
  const r = await attempt(async () => {
    const who = await requireCan("calls");
    const outcome = z.enum(["no_answer", "call_again", "done"], "Choose the result").parse(text(f, "outcome"));
    const note = z.string().min(2, "Add a short note").max(500).parse(text(f, "note"));
    await audit(who, `Assisted booking call: ${OUTCOMES[outcome]}`, await logCall(text(f, "ref"), who, outcome, note));
    done = outcome === "done";
    return "Saved.";
  });
  if (r.ok && done) redirect("/admin/calls");
  return r;
}

// ---- Customers ----

export async function eraseCustomerData(f: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const who = await requireCan("manage");
    if (text(f, "confirm").toUpperCase() !== "ERASE") throw new Error('Type "ERASE" to confirm.');
    const n = await eraseCustomer(text(f, "customerId"));
    await audit(who, `Erased a customer's personal details from ${n} order${n > 1 ? "s" : ""}`);
    return "Erased.";
  });
  if (r.ok) redirect("/admin/customers?erased=1");
  return r;
}

// ---- Settings ----

export async function saveFees(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const read = (c: string) => {
      const get = (k: string) => {
        const n = money("Price").parse(text(f, `${c}.${k}`));
        if (n < 1) throw new Error("Prices must be at least 1.");
        return n;
      };
      return { short: get("short"), long: get("long"), assisted: get("assisted") };
    };
    const fees = { EUR: read("EUR"), ZAR: read("ZAR"), AUD: read("AUD"), BRL: read("BRL") };
    const sellAssisted = f.get("sellAssisted") === "on";
    const before = (await getSettings()).sellAssisted;
    await changeSettings(() => ({ fees, sellAssisted }));
    if (sellAssisted !== before) await audit(who, `${sellAssisted ? "Started" : "Stopped"} selling Assisted Booking`);
    await audit(who, `Changed prices to ${CURRENCIES.map((c) => `${c} ${Object.values(fees[c]).join("/")}`).join(", ")}`);
    return "Prices saved. New checkouts use them straight away.";
  });
}

export async function saveSeller(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const line = z.string().max(300, "Keep each field under 300 characters");
    const get = (k: string) => line.parse(text(f, k));
    const email = get("email");
    if (email) z.string().email("Enter a valid email address").parse(email);
    const next = { seller: { legalName: get("legalName"), address: get("address"), regNo: get("regNo"), email } };
    await changeSettings(() => next);
    await audit(who, "Changed the business details");
    return "Saved. New payments use these details; earlier ones keep theirs.";
  });
}

const vatRate = (s: string) => {
  const n = Number(s.replace(",", ".").replace("%", ""));
  if (!s || !(n >= 0 && n <= 40)) throw new Error("Enter a VAT rate between 0 and 40.");
  return n;
};

export async function saveVat(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const lines = text(f, "countries").split("\n").map((l) => l.trim()).filter(Boolean);
    const countries = lines.map((l) => {
      const [c, rate = "", ...number] = l.split(/\s+/);
      const country = c.toUpperCase();
      if (!isCountry(country) || country === "PT") throw new Error(`"${l}": start each line with a two-letter country code other than PT, such as ZA 15.`);
      return { country, rate: vatRate(rate), number: number.join(" ").slice(0, 40) || undefined };
    });
    if (new Set(countries.map((c) => c.country)).size !== countries.length) throw new Error("List each country once.");
    const keepYears = z.coerce.number().int().min(1).max(30, "Keep proof for 1 to 30 years").parse(text(f, "keepYears"));
    const each = (k: string) => ({ blueprint: f.get(`${k}.blueprint`) === "on", assisted: f.get(`${k}.assisted`) === "on" });
    const on = (x: Record<string, boolean>) => Object.keys(x).filter((k) => x[k]).join(", ") || "nothing";
    const vat = { number: text(f, "number").slice(0, 40), rate: vatRate(text(f, "rate")), automated: each("automated"), outsideEu: each("outside"), countries, keepYears };
    await changeSettings(() => ({ vat }));
    await audit(who, `Changed VAT: ${vat.number ? `registered, ${vat.rate}%` : "not registered"}; fully automated: ${on(vat.automated)}; outside the EU without VAT: ${on(vat.outsideEu)}; other countries: ${countries.map((c) => `${c.country} ${c.rate}%`).join(", ") || "none"}; proof kept ${keepYears} years`);
    return "Saved. New payments use these rules; earlier ones keep theirs.";
  });
}

export async function savePrimavera(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const get = (k: string) => z.string().regex(/^[\p{L}\p{N} ._/-]{0,30}$/u, "Codes can have up to 30 letters, digits, spaces and . _ / -").parse(text(f, k));
    const on = f.get("on") === "on";
    const from = text(f, "from") && z.iso.date("Choose the first day to send").parse(text(f, "from"));
    const primavera = {
      on, from, saleType: get("saleType"), refundType: get("refundType"), series: get("series"), customer: get("customer"), payment: get("payment"),
      blueprint: get("blueprint"), assisted: get("assisted"), vatCodes: { portugal: get("vat.portugal"), outside_eu: get("vat.outside_eu"), eu_business: get("vat.eu_business") },
      rand: z.enum(["wait", "rand_per_euro", "euro_per_rand"], "Choose how sales in other currencies are sent").parse(text(f, "rand")),
    };
    if (on) {
      const problem = !from ? "Choose the first day to send." : setupProblem(primavera) ?? connectionProblem(true);
      if (problem) throw new Error(`Not switched on. ${problem}`);
    }
    await changeSettings(() => ({ primavera }));
    await audit(who, `Changed the Primavera connection: sending ${on ? `on, from ${from}` : "off"}, other currencies ${{ wait: "wait", rand_per_euro: "as units for 1 euro", euro_per_rand: "as euro for 1 unit" }[primavera.rand]}`);
    return on ? "Saved. Finished days are sent automatically." : "Saved. Nothing is sent automatically.";
  });
}

export async function setVat(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("billing");
    const orderId = text(f, "orderId");
    const to = z.enum(["portugal", "outside_eu", "eu_business", "country"], "Choose the VAT").parse(text(f, "to"));
    const note = z.string().min(3, "Say why, and what you checked").max(300).parse(text(f, "note"));
    const { late } = await changeVat(orderId, text(f, "paymentRef"), to, note, who.name, (await getSettings()).vat);
    await audit(who, `Set VAT to "${TREATMENT[to]}": ${note}`, orderId);
    return late ? "Saved. This sale's day has already closed, so also correct its invoice in your invoicing system." : "Saved.";
  });
}

export async function addAdSpend(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("analytics");
    const entry = {
      id: newId(),
      date: z.iso.date("Choose a date").parse(text(f, "date")),
      market: market.parse(text(f, "market")),
      source: z.string().regex(/^[a-z0-9._-]{1,40}$/, "Source: use the utm_source from your ad link, such as meta or google").parse(text(f, "source").toLowerCase()),
      amount: money("Amount").parse(text(f, "amount")),
      currency: market.parse(text(f, "currency")),
    };
    await changeSettings((s) => ({ adSpend: [...s.adSpend, entry] }));
    await audit(who, `Added ad spend: ${entry.amount} ${entry.currency} on ${entry.source}, ${entry.date}`);
    return "Added.";
  });
}

export async function removeAdSpend(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("analytics");
    const id = text(f, "id");
    await changeSettings((s) => ({ adSpend: s.adSpend.filter((a) => a.id !== id) }));
    await audit(who, "Removed an ad spend entry");
    return "Removed.";
  });
}

// ---- Staff ----

export async function createStaff(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const name = z.string().min(1, "Enter a name").max(80).parse(text(f, "name"));
    const input = { name, email: z.string().email("Enter a valid email address").parse(text(f, "email")), role: role.parse(text(f, "role")), password: password.parse(String(f.get("password") ?? "")) };
    await addStaff(input);
    await audit(who, `Added ${name} as ${ROLES[input.role].label}`);
    return `${name} can now sign in. Give them their password in person or by phone, and ask them to change it.`;
  });
}

export async function editStaff(f: FormData): Promise<Result> {
  return attempt(async () => {
    const who = await requireCan("manage");
    const id = text(f, "id");
    if (id === who.id) throw new Error("You can't change your own access.");
    const newPassword = String(f.get("password") ?? "");
    const active = text(f, "active") === "yes";
    const patch = { role: role.parse(text(f, "role")), active, password: newPassword ? password.parse(newPassword) : undefined };
    const name = await changeStaff(id, patch);
    await audit(who, `Changed ${name}: ${ROLES[patch.role].label}, ${active ? "active" : "switched off"}${newPassword ? ", new password" : ""}`);
    return "Saved.";
  });
}

export async function changeMyPassword(f: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const who = await currentStaff();
    if (!who) throw new Error("You've been signed out. Sign in again.");
    if (who.id === OWNER.id) throw new Error("The owner password is ADMIN_PASSWORD in the server's settings file.");
    if (!(await checkPassword(who.id, String(f.get("current") ?? "")))) throw new Error("Your current password isn't right.");
    await changeStaff(who.id, { password: password.parse(String(f.get("password") ?? "")) });
    await audit(who, "Changed their password");
    return "Changed.";
  });
  if (r.ok) redirect("/admin/login?changed=1");
  return r;
}
