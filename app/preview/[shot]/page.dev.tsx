import { notFound } from "next/navigation";
import { Preview, type Shot } from "./preview.dev";

const SHOTS = ["sign-in", "sign-in-sent", "sign-up", "step-1", "step-2", "step-3", "first-case", "modal-1", "modal-2", "modal-3"];

/**
 * Development only: the `.dev.tsx` extension is a page extension in `next dev` alone (next.config.ts),
 * so this route and the mocks it imports are not part of a production build. It renders the auth and
 * setup screens in fixed states for screenshots, with no database, email or Prior API behind them.
 */
export default async function PreviewPage({ params }: { params: Promise<{ shot: string }> }) {
  const { shot } = await params;
  if (!SHOTS.includes(shot)) notFound();
  return <Preview shot={shot as Shot} />;
}
