import { MUAC_BANDS, MUAC_REF } from "@/oc/lib/clinical/paediatric/muac";

/**
 * Illustration of a MUAC tape: red, yellow and green zones at the CMAM 2016
 * cut-offs for the child's age band (6-59 months when age is not known yet),
 * with a marker at the measurement entered. Drawn in code from the same
 * cut-offs the classification uses; it shows, it does not classify.
 */
export function MuacTape({ muacCm, ageMonths }: { muacCm: number | null; ageMonths: number | null }) {
  const band = MUAC_BANDS.find((b) => ageMonths != null && ageMonths >= b.min && ageMonths < b.max) ?? MUAC_BANDS[0];
  const lo = Math.floor(band.sam - 3);
  const hi = Math.ceil(band.mam + 3);
  const W = 320;
  const x = (cm: number) => ((Math.min(Math.max(cm, lo), hi) - lo) / (hi - lo)) * W;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const value = muacCm != null && Number.isFinite(muacCm) ? muacCm : null;
  return (
    <figure className="m-0 rounded-lg border border-line bg-white p-3">
      <svg viewBox={`-10 -14 ${W + 20} 62`} className="w-full" role="img" aria-label={`MUAC tape for ${band.band}: red below ${band.sam} cm, yellow ${band.sam} to below ${band.mam} cm, green ${band.mam} cm and above${value != null ? `; marker at ${value} cm` : ""}`}>
        <rect x={0} y={0} width={x(band.sam)} height={18} rx={3} fill="#c8372d" />
        <rect x={x(band.sam)} y={0} width={x(band.mam) - x(band.sam)} height={18} fill="#e8b62c" />
        <rect x={x(band.mam)} y={0} width={W - x(band.mam)} height={18} rx={3} fill="#3f8f4f" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={18} y2={24} stroke="#33433a" strokeWidth={1} />
            <text x={x(t)} y={34} textAnchor="middle" fontSize={8} fill="#33433a">{t}</text>
          </g>
        ))}
        <text x={x(band.sam) / 2} y={12.5} textAnchor="middle" fontSize={8} fontWeight={600} fill="#fff">SAM</text>
        <text x={(x(band.sam) + x(band.mam)) / 2} y={12.5} textAnchor="middle" fontSize={8} fontWeight={600} fill="#2b2410">MAM</text>
        <text x={(x(band.mam) + W) / 2} y={12.5} textAnchor="middle" fontSize={8} fontWeight={600} fill="#fff">Normal</text>
        {value != null ? (
          <g>
            <path d={`M${x(value) - 5},-12 L${x(value) + 5},-12 L${x(value)},-2 Z`} fill="#13371b" />
            <text x={x(value)} y={45} textAnchor="middle" fontSize={8} fontWeight={700} fill="#13371b">{value} cm</text>
          </g>
        ) : null}
      </svg>
      <figcaption className="mt-1 text-xs text-ink-2">
        MUAC tape colours for {band.band} (cm). Illustration from {MUAC_REF}.
      </figcaption>
    </figure>
  );
}
