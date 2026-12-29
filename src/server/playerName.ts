import { MAX_NAME_LENGTH, type ErrorCode } from '../shared/protocol.ts';

/** Removes invisible characters and spare spaces, so that names which look the same are the same. */
export function cleanName(name: string): string {
  return name
    .normalize('NFKC')
    .replace(/\s/gu, ' ')
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/ +/g, ' ')
    .trim();
}

export function nameProblem(cleanedName: string): ErrorCode | undefined {
  if (cleanedName === '') return 'name-missing';
  if ([...cleanedName].length > MAX_NAME_LENGTH) return 'name-too-long';
  return undefined;
}

export function isSameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
