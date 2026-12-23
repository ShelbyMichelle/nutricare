/**
 * LMS method mathematics used by the WHO growth standards.
 * Pure functions; no data access.
 */

export interface Lms {
  l: number;
  m: number;
  s: number;
}

/** Complementary error function: positive-term series for |x| <= 3, continued fraction beyond (accurate to about 1e-12). */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x <= 3) {
    let term = x;
    let sum = x;
    for (let n = 1; n < 200; n++) {
      term *= (2 * x * x) / (2 * n + 1);
      sum += term;
      if (term < 1e-17 * sum) break;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum;
  }
  const q = 1 / (2 * x * x);
  let t = 0;
  for (let k = 80; k >= 1; k--) t = (k * q) / (1 + t);
  return Math.exp(-x * x) / (x * Math.sqrt(Math.PI)) / (1 + t);
}

/** Standard normal cumulative distribution, Phi(z). */
export const normalCdf = (z: number): number => 0.5 * erfc(-z / Math.SQRT2);

/** Percentile (0 to 100) for a z-score. */
export const percentileFromZ = (z: number): number => 100 * normalCdf(z);

/** Raw LMS z-score: ((X/M)^L - 1) / (L*S), or ln(X/M)/S when L = 0. */
export function zRaw(x: number, { l, m, s }: Lms): number {
  if (!(x > 0)) throw new RangeError("measurement must be > 0");
  return l === 0 ? Math.log(x / m) / s : (Math.pow(x / m, l) - 1) / (l * s);
}

/** Measurement at a given z (inverse LMS). */
export function valueAtZ(z: number, { l, m, s }: Lms): number {
  return l === 0 ? m * Math.exp(s * z) : m * Math.pow(1 + l * s * z, 1 / l);
}

/**
 * WHO z-score. Beyond |3| the z is recomputed from the SD2 to SD3 spacing
 * (WHO Anthro method), so the tails are linear in measurement units.
 */
export function zWho(x: number, lms: Lms, adjustExtremes: boolean): { z: number; adjusted: boolean } {
  const z = zRaw(x, lms);
  if (!adjustExtremes || Math.abs(z) <= 3) return { z, adjusted: false };
  const sd3pos = valueAtZ(3, lms);
  const sd2pos = valueAtZ(2, lms);
  const sd3neg = valueAtZ(-3, lms);
  const sd2neg = valueAtZ(-2, lms);
  if (z > 3) return { z: 3 + (x - sd3pos) / (sd3pos - sd2pos), adjusted: true };
  return { z: -3 - (sd3neg - x) / (sd2neg - sd3neg), adjusted: true };
}
