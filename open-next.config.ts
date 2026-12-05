import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext adapter config for Cloudflare Workers. Every console route is dynamic and reads go through
 * our own in-isolate cache (lib/api/server/cache.ts), so no Next incremental cache (R2/KV) is needed.
 */
export default defineCloudflareConfig();
