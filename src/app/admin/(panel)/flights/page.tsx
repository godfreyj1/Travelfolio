import Link from "next/link";
import { finishFlightNow, flightNotBooked } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import Tile from "@/components/admin/Tile";
import { requirePage } from "@/lib/admin";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import { searchUsage } from "@/lib/duffel-usage";
import { listFlights, needsPerson, type FlightBooking } from "@/lib/flight-booking";
import { bookingOff } from "@/lib/flight-gate";
import { duffelMode } from "@/lib/providers/duffel-api";

const STATUS: Record<FlightBooking["status"], string> = { priced: "Price shown", paying: "At checkout", booking: "Booking now", booked: "Booked", failed: "Not booked", unsure: "Needs checking" };
const MONEY = { held: "Held, not charged", taken: "Charged", freed: "Released" } as const;

export default async function Flights() {
  await requirePage("billing");
  const [use, list] = await Promise.all([searchUsage(), listFlights()]);
  const off = bookingOff();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Flights</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Duffel searches this month" value={use.used} note={`With the ${duffelMode()} key`} />
        <Tile label="Our monthly limit" value={use.limit ?? "None"} note={use.limit === null ? "Test searches are free. Set DUFFEL_SEARCH_LIMIT to try one" : `Free checks stop at ${use.freeLimit}`} />
      </div>
      {use.state === "stopped" && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">The limit is reached. Every flight price is our own estimate until next month, or until you raise DUFFEL_SEARCH_LIMIT.</p>}
      {use.state === "free_stopped" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Free budget checks now use our own flight estimates. The searches left are kept for customers who paid.</p>}
      {use.state === "near" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Free budget checks will soon switch to our own flight estimates for the rest of the month.</p>}
      <p className="text-sm text-slate-600">{off ? `Customers can't book flights with us: ${off}.` : "Test bookings are on. No tickets are issued and no real money moves."}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Booking</th><th>Made</th><th>Flights</th><th className="num">Customer pays</th><th className="num">We pay Duffel</th><th>Status</th><th>Card</th><th>To do</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8} className="text-center text-slate-500">No flight bookings yet.</td></tr>}
            {list.slice(0, 200).map((b) => (
              <tr key={b.key}>
                <td className="font-mono">{b.ref}<br /><Link className="text-brand underline" href={`/admin/orders/${b.orderId}`}>{b.orderId}</Link></td>
                <td className="whitespace-nowrap">{dateTime(b.createdAt)}</td>
                <td>{b.carrier}<br />{b.legs.map((l) => `${l.from}–${l.to}`).join(", ")}</td>
                <td className="num">{fmtExact(b.price.amount, b.price.currency)}</td>
                <td className="num">{b.fare.amount} {b.fare.currency}</td>
                <td className={needsPerson(b) ? "font-semibold text-rose-700" : ""}>{STATUS[b.status]}{b.booked && <><br /><span className="font-mono text-xs">{b.booked.airlineRef} · {b.booked.duffelId}</span></>}</td>
                <td>{b.money ? MONEY[b.money] : "-"}</td>
                <td className="space-y-2">
                  {b.problem && <p className="max-w-xs text-xs text-slate-600">{b.problem}</p>}
                  {(b.status === "unsure" || b.money === "held") && <ActionForm action={finishFlightNow} submit="Check again" variant="link" hidden={{ key: b.key }} />}
                  {b.status === "unsure" && <ActionForm action={flightNotBooked} submit="It wasn't booked: release the card" variant="link" hidden={{ key: b.key }}>
                    <label className="flex gap-2 text-xs"><input type="checkbox" name="looked" value="yes" required />I looked in the Duffel dashboard and there is no order</label>
                  </ActionForm>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Cancel or change a booking in the Duffel dashboard, and refund the customer in Stripe. This page doesn&apos;t follow either yet.</p>
    </div>
  );
}

/** Reads per-request data (cookies, bookings); render on demand. */
export const instant = false;
