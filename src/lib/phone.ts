/** Accepts 07XX, 01XX, 7XX, 1XX, 2547XX, +2547XX (spaces/dashes ok). Returns "07XXXXXXXX" or null. */
export function normalizeKenyanPhone(input: string): string | null {
  let d = input.replace(/[\s\-()]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('254')) d = '0' + d.slice(3);
  else if (/^[71]\d{8}$/.test(d)) d = '0' + d;
  return /^0[71]\d{8}$/.test(d) ? d : null;
}
/** "0712345678" (or any form normalizeKenyanPhone takes) as "07••• ••678", for showing a payout number. */
export function maskKenyanPhone(input: string): string {
  const local = normalizeKenyanPhone(input) ?? input.replace(/\s/g, '');
  if (local.length < 6) return local;
  return `${local.slice(0, 2)}••• ••${local.slice(-3)}`;
}
