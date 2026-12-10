import type { IconName } from "@/components/ui/icon";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  count?: string;
  hint?: string;
  key: string;
}

export const NAV: NavItem[] = [
  { key: "home", href: "/console/setup", label: "Home", icon: "home", hint: "g h" },
  { key: "overview", href: "/console/overview", label: "Overview", icon: "overview", hint: "g o" },
  { key: "cases", href: "/console/cases", label: "Cases", icon: "cases", count: "9", hint: "g c" },
  { key: "memory", href: "/console/memory", label: "Memory", icon: "memory", count: "12", hint: "g m" },
];

export const DEV_NAV: NavItem[] = [
  { key: "keys", href: "/console/keys", label: "API keys", icon: "key", hint: "g k" },
  { key: "playground", href: "/console/playground", label: "Playground", icon: "playground", hint: "g p" },
  { key: "subjects", href: "/console/subjects", label: "Subjects", icon: "subjects", hint: "g s" },
  { key: "check-backs", href: "/console/check-backs", label: "Check-backs", icon: "clock", hint: "g b" },
  { key: "evals", href: "/console/evals", label: "Evals", icon: "evals", hint: "g e" },
  { key: "adapters", href: "/console/adapters", label: "Adapters", icon: "adapters", hint: "g a" },
];

export const TITLES: Record<string, string> = {
  setup: "Setup", overview: "Overview", cases: "Cases", memory: "Memory", keys: "API keys", playground: "Playground",
  subjects: "Subjects", "check-backs": "Check-backs", evals: "Evals", adapters: "Adapters", usage: "Usage", settings: "Settings",
};
