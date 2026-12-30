/** Codes can be typed in any case and with spaces around them. */
export function cleanCode(code: string): string {
  return code.trim().toUpperCase();
}
