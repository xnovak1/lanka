const PARAMETER = 'code';

/** The link that lets a friend join this Session. */
export function sessionLink(code: string): string {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(PARAMETER, code);
  return url.href;
}

/** The code in the link that opened this page, if any. */
export function linkedCode(): string {
  return new URLSearchParams(location.search).get(PARAMETER) ?? '';
}
