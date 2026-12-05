import { StatusPage } from "@/components/status-page";

/** Shown instead of the console when the server's settings are missing. Names settings, never values. */
export function ConfigError({ problems }: { problems: string[] }) {
  return (
    <StatusPage code="Not configured" title="The console is not connected to Prior yet.">
      <p className="mb-3">The server is missing settings it needs to run:</p>
      <ul className="mb-3 list-disc pl-5 font-mono text-[13px]">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="mb-3">
        On Cloudflare, set <span className="font-mono">PRIOR_API_KEY</span>, <span className="font-mono">BETTER_AUTH_SECRET</span> and{" "}
        <span className="font-mono">RESEND_API_KEY</span> with <span className="font-mono">wrangler secret put</span>; set{" "}
        <span className="font-mono">PRIOR_API_URL</span>, <span className="font-mono">BETTER_AUTH_URL</span> and{" "}
        <span className="font-mono">AUTH_MODE</span> under vars in wrangler.jsonc; bind Hyperdrive to Postgres. Then deploy again. Locally,
        put them in .env.local.
      </p>
      <p>
        <span className="font-mono">/api/healthz</span> answers with the same list, and nothing more.
      </p>
    </StatusPage>
  );
}
