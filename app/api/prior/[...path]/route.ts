import { proxy } from "@/lib/api/proxy/handle";

/** Server proxy for the Prior API. The browser calls /api/prior/v1/...; the key stays on the server. */
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: Request, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}

export async function POST(req: Request, ctx: Ctx) {
  return proxy(req, (await ctx.params).path);
}
