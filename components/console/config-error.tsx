import { StatusPage } from "@/components/status-page";

/** Shown instead of the console when the server's Prior settings are missing. Names settings, never values. */
export function ConfigError({ problems }: { problems: string[] }) {
  return (
    <StatusPage code="Not configured" title="The console is not connected to Prior yet.">
      <p className="mb-3">The server is missing settings it needs to read your data:</p>
      <ul className="mb-3 list-disc pl-5 font-mono text-[13px]">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p>
        On Cloudflare, set <span className="font-mono">PRIOR_API_KEY</span> with <span className="font-mono">wrangler secret put</span> and{" "}
        <span className="font-mono">PRIOR_API_URL</span> under vars in wrangler.jsonc, then deploy again. Locally, put both in .env.local.
      </p>
    </StatusPage>
  );
}
