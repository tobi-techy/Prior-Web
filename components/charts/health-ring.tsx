/** Memory health ring, 0–100, green arc on a soft track. */
export function HealthRing({ score }: { score: number }) {
  const c = 2 * Math.PI * 42;
  return (
    <div className="relative size-[104px] flex-none" role="img" aria-label={`Memory health ${score} out of 100`}>
      <svg viewBox="0 0 104 104" aria-hidden="true" className="block size-full">
        <circle cx="52" cy="52" r="42" fill="none" strokeWidth="10" stroke="var(--soft)" />
        <circle cx="52" cy="52" r="42" fill="none" strokeWidth="10" stroke="var(--g)" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 52 52)" />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[28px] leading-none font-semibold text-ink tabular-nums">{score}</b>
    </div>
  );
}
