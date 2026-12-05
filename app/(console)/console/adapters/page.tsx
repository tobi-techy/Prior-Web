import type { Metadata } from "next";
import { Adapters } from "@/components/console/adapters";

export const metadata: Metadata = { title: "Adapters" };

export default function Page() {
  return <Adapters />;
}
