/** Seven tiny bars for fires per day on the Memory list. */
export function SparkBars({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(11, ...values);
  return (
    <span className="inline-flex h-[18px] items-end gap-0.5" role="img" aria-label={label}>
      {values.map((v, i) => (
        <i key={i} className="block w-1 rounded-[1px] bg-sub" style={{ height: `${Math.round((v / max) * 100)}%` }} />
      ))}
    </span>
  );
}
