import type { Resource } from "@/lib/types";

/** Skeleton rows while a screen's first answer is on its way. */
export function ScreenSkeleton({ rows = 6, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div className="mx-auto w-full max-w-[1200px] pt-2" role="status" aria-label={label} aria-busy="true">
      <div className="skel mb-3 h-8 w-64 rounded-md" />
      <div className="skel mb-6 h-4 w-96 max-w-full rounded" />
      <div className="mb-6 grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-ln max-[1080px]:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="p-6">
            <div className="skel mb-3 h-3 w-24 rounded" />
            <div className="skel h-8 w-20 rounded" />
          </div>
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel mb-2 h-11 w-full rounded-md" />
      ))}
    </div>
  );
}

/** Error state with what failed and a retry. Never shows sample numbers. */
export function ScreenError({ title, error, retry }: { title: string; error: string; retry?: () => void }) {
  return (
    <div className="grid min-h-60 place-items-center text-center" role="alert">
      <div className="max-w-[460px]">
        <p className="h mb-1">{title} could not load</p>
        <p className="text-sub">{error}</p>
        {retry ? (
          <button type="button" className="btn mt-4" onClick={retry}>
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Renders loading or error for a resource with no data yet; otherwise renders children with the data. */
export function Gate<T>({ r, title, children }: { r: Resource<T>; title: string; children: (data: T) => React.ReactNode }) {
  if (r.data !== undefined) return <>{children(r.data)}</>;
  if (r.error) return <ScreenError title={title} error={r.error} retry={r.retry} />;
  return <ScreenSkeleton label={`Loading ${title}`} />;
}
