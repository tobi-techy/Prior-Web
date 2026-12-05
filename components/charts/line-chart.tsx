/** Small multi-line SVG chart with a hairline grid and end labels. Used on Evals. */
export function LineChart({ series, labels, height = 200, unit = "%" }: { series: { name: string; values: number[]; color: string; dashed?: boolean; width?: number }[]; labels: string[]; height?: number; unit?: string }) {
  const all = series.flatMap((s) => s.values);
  const max = Math.ceil(Math.max(...all) / 5) * 5;
  const min = Math.min(0, Math.floor(Math.min(...all)));
  const W = 640;
  const pad = { l: 34, r: 92, t: 10, b: 24 };
  const x = (i: number) => pad.l + (i / (labels.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (height - pad.t - pad.b);
  const ticks = [min, (min + max) / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={series.map((s) => `${s.name} ends at ${s.values.at(-1)}${unit}`).join(", ")}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--ln)" />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-sub font-mono text-[11px]">
            {t}
            {unit}
          </text>
        </g>
      ))}
      {labels.map((l, i) => (i % Math.ceil(labels.length / 7) === 0 || i === labels.length - 1 ? <text key={l} x={x(i)} y={height - 6} textAnchor="middle" className="fill-sub font-mono text-[11px]">{l}</text> : null))}
      {series.map((s) => (
        <g key={s.name}>
          <polyline fill="none" stroke={s.color} strokeWidth={s.width ?? 1.5} strokeDasharray={s.dashed ? "4 3" : undefined} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
          <text x={x(s.values.length - 1) + 6} y={y(s.values.at(-1) ?? 0) + 4} className="font-mono text-[11px]" fill={s.color}>
            {s.name.split(" ")[0]} {s.values.at(-1)}
            {unit}
          </text>
        </g>
      ))}
    </svg>
  );
}
