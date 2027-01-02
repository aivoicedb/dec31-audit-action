// Turns a scan into a Shields endpoint badge. Used by this action and by aivoicedb.com/api/badge.
// Green needs all of these: the scan finished, it read files, it found nothing, and it is recent.
// Anything else that is not a count of findings is "unknown".
export const LABEL = 'voice audit';
export const MAX_AGE_DAYS = 30;
const DAY = 86_400_000;
const isCount = n => Number.isSafeInteger(n) && n >= 0;
const badge = (message, color) => ({schemaVersion:1,label:LABEL,message,color});

/** scan: {complete, scannedFiles, toFix, scannedAt} where scannedAt is an ISO time. */
export function scanBadge(scan, now = Date.now()) {
  const unknown = badge('unknown','lightgrey');
  if (!scan || scan.complete !== true || !isCount(scan.scannedFiles) || !scan.scannedFiles || !isCount(scan.toFix)) return unknown;
  // Date.parse accepts almost anything, so only the exact form this action writes counts.
  const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(scan.scannedAt) ? Date.parse(scan.scannedAt) : NaN;
  // A scan from the future is a broken clock or an edited file.
  if (!(at <= now + 3_600_000) || now - at > MAX_AGE_DAYS*DAY) return unknown;
  return scan.toFix ? badge(scan.toFix+' to fix','red') : badge('clean','brightgreen');
}

/** True when a value is a Shields endpoint badge with the four fields we write. */
export const isBadge = b => Boolean(b) && typeof b === 'object' && b.schemaVersion === 1 &&
  [b.label,b.message,b.color].every(v=>typeof v === 'string' && v.length > 0);
