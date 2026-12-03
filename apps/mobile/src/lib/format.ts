/**
 * Display-only formatting helpers. They never change what is sent to or
 * received from the API; they only make backend values readable.
 */

/** "RHODES_PARK" -> "Rhodes Park". Falls back to a neutral label when empty. */
export function formatAreaCode(code?: string | null): string {
  if (!code) return 'Unspecified area';
  return code
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Time only for today's alerts; "12 Nov, 14:05" for anything older. */
export function formatAlertTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;

  const day = date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  return `${day}, ${time}`;
}
