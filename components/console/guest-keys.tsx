import Link from "next/link";

/**
 * Keys for a guest: their own copy has none of its own to show. The API hides guest keys from
 * `GET /v1/keys`, so the page asks for nothing at all rather than drawing the demo agent's prefixes
 * as though they were the guest's.
 */
export function GuestKeys() {
  return (
    <div className="stagger mx-auto w-full max-w-[1200px]">
      <div className="mt-2 mb-6 flex items-center gap-4 border-b border-ln pb-5">
        <p className="h min-w-0 truncate">No keys yet.</p>
      </div>
      <div className="grid min-h-60 place-items-center rounded-[10px] border border-dashed border-ln text-center">
        <div className="max-w-[460px] px-6 py-10">
          <p className="h mb-1">Your copy has no keys of its own</p>
          <p className="text-sub">
            The console holds one for your sandbox and it expires with the copy. Sign in to create a key for your own agent and call
            Prior from your code.
          </p>
          <Link className="btn btn-ink mt-4" href="/sign-in">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
