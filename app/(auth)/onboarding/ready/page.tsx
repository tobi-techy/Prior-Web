import { redirect } from "next/navigation";

/** The old "agent ready" screen is gone: setup decides between the wizard and the console. */
export default function AgentReadyPage() {
  redirect("/onboarding");
}
