/** Normalise an API list response ({ items } or a plain array) to an array. */
export function asArray<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

const byDate = (field: string) => (a: Record<string, unknown>, b: Record<string, unknown>) =>
  new Date(String(b[field] ?? 0)).getTime() - new Date(String(a[field] ?? 0)).getTime();

/** Most recent item by a date field. */
export const latestByDate = <T extends Record<string, unknown>>(list: T[] | null | undefined, field: string) =>
  list?.length ? [...list].sort(byDate(field))[0] : null;
