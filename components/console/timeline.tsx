/** Signature timeline: ink past, a cutoff line, hatched future, small labelled ticks. */
export function Timeline({ ticks, cut }: { ticks: { at: number; label: string }[]; cut: number }) {
  return (
    <div className="tl" role="img" aria-label={`Timeline: ${ticks.map((t) => t.label).join(", ")}. Everything right of the cutoff is hidden.`}>
      <div className="tl-past" style={{ width: `${cut}%` }} />
      <div className="tl-fut" style={{ left: `${cut}%` }} />
      <div className="tl-cut" style={{ left: `${cut}%` }}>
        <span>cutoff</span>
      </div>
      {ticks.map((t, i) => (
        <span
          key={t.label}
          className={`tl-tick ${t.at > cut ? "is-fut" : ""} ${i % 2 ? "is-r2" : ""} ${t.at < 12 ? "is-l" : t.at > 88 ? "is-r" : ""}`}
          style={{ left: `${t.at}%` }}
        >
          <span>{t.label}</span>
        </span>
      ))}
    </div>
  );
}
