type Cell = string | number | null;

/** A file that Excel opens with correct Arabic: byte order mark, commas, CRLF. */
export const toCsv = (rows: Cell[][]) => `\ufeff${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`;

function cell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  // Excel would run a text such as =HYPERLINK(...) as a formula. The apostrophe makes it a text again.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
