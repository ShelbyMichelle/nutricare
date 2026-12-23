/** Deep compare with a tight tolerance on numbers (floating point order of operations). */
export function same(a: unknown, b: unknown, path = "$"): string | null {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) ? null : `${path}: ${a} vs ${b}`;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path}: length ${a.length} vs ${b.length} ${JSON.stringify(a).slice(0, 300)} || ${JSON.stringify(b).slice(0, 300)}`;
    for (let i = 0; i < a.length; i++) { const d = same(a[i], b[i], `${path}[${i}]`); if (d) return d; }
    return null;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const o1 = a as Record<string, unknown>, o2 = b as Record<string, unknown>;
    const ka = Object.keys(o1).filter((k) => o1[k] !== undefined).sort();
    const kb = Object.keys(o2).filter((k) => o2[k] !== undefined).sort();
    if (ka.join() !== kb.join()) return `${path}: keys ${ka} vs ${kb}`;
    for (const k of ka) { const d = same(o1[k], o2[k], `${path}.${k}`); if (d) return d; }
    return null;
  }
  return a === b ? null : `${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`;
}
