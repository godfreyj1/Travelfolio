type Cell = string | number | undefined;

/** Customers type some of these values, so anything a spreadsheet would run as a formula is made plain text. */
function cell(v: Cell): string {
  if (v === undefined) return "";
  if (typeof v === "number") return String(v);
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Starts with a byte-order mark so Excel reads accents correctly. */
export const toCsv = (head: string[], rows: Cell[][]) => `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
