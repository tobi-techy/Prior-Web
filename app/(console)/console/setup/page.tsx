import type { Metadata } from "next";
import { Setup } from "@/components/console/setup";

export const metadata: Metadata = { title: "Setup" };

export default function Page() {
  return <Setup />;
}
