import { describe, expect, it } from "vitest";
import { segmentsOf } from "./duffel";

describe("segmentsOf", () => {
  it("names the airline, flight number and operating airline for each flight", () => {
    const slice = {
      segments: [
        {
          marketing_carrier: { name: "TAP Air Portugal", iata_code: "TP" },
          marketing_carrier_flight_number: "576",
          operating_carrier: { name: "TAP Air Portugal", iata_code: "TP" },
          origin: { iata_code: "LIS" }, destination: { iata_code: "FRA" },
          departing_at: "2027-04-12T07:40:00", arriving_at: "2027-04-12T11:30:00",
        },
        {
          marketing_carrier: { name: "Lufthansa", iata_code: "LH" },
          marketing_carrier_flight_number: "716",
          operating_carrier: { name: "ANA", iata_code: "NH" },
          origin: { iata_code: "FRA" }, destination: { iata_code: "HND" },
          departing_at: "2027-04-12T13:20:00", arriving_at: "2027-04-13T08:05:00",
        },
      ],
    };
    const out = segmentsOf(slice, { name: "TAP Air Portugal", iata_code: "TP" });
    expect(out[0]).toEqual({ airline: "TAP Air Portugal", airlineCode: "TP", flightNumber: "TP 576", from: "LIS", to: "FRA", departAt: "2027-04-12T07:40", arriveAt: "2027-04-12T11:30" });
    expect(out[1].flightNumber).toBe("LH 716");
    expect(out[1].operatedBy).toBe("ANA");
  });

  it("falls back to the offer's airline when a segment has no marketing airline", () => {
    const out = segmentsOf({ segments: [{ origin: { iata_code: "JNB" }, destination: { iata_code: "LIS" }, departing_at: "2027-04-12T19:00:00", arriving_at: "2027-04-13T06:00:00" }] }, { name: "South African Airways", iata_code: "SA" });
    expect(out[0].airline).toBe("South African Airways");
    expect(out[0].flightNumber).toBe("SA");
  });
});
