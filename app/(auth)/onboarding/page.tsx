import type { Metadata } from "next";
import { CreateAgent } from "@/components/auth/create-agent";

export const metadata: Metadata = { title: "Set up your agent" };

export default function OnboardingPage() {
  return <CreateAgent />;
}
