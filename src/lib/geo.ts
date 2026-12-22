/** Country of an internet address, looked up in a file on this server so the address isn't sent to anyone. */
import { readFileSync } from "fs";
import path from "path";
import { Reader, type CountryResponse } from "mmdb-lib";

const FILE = "node_modules/@ip-location-db/geo-whois-asn-country-mmdb/geo-whois-asn-country.mmdb";
let reader: Reader<CountryResponse> | null = null;

export function countryOfIp(ip: string): string | undefined {
  try {
    reader ??= new Reader<CountryResponse>(readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), FILE)));
    const hit = reader.get(ip.replace(/^::ffff:/i, "")) as unknown as { country_code?: string } | null;
    return hit?.country_code || undefined;
  } catch (e) {
    if (!reader) console.error("[geo]", e); // the file is missing; an odd address is normal
    return undefined;
  }
}
