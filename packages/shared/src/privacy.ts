/**
 * Masks an email for display (CLAUDE.md rule 8: never show a full email).
 * Keeps the first two letters of the name (one if it is short) and the domain;
 * always five stars, so the length of the name is not revealed.
 *   ranbeer@gmail.com -> ra*****@gmail.com
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '*****';
  const name = email.slice(0, at);
  const domain = email.slice(at + 1);
  const keep = name.length <= 3 ? 1 : 2;
  return `${name.slice(0, keep)}*****@${domain}`;
}
