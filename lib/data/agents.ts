export const AGENTS = [
  { id: "launch-scout", name: "Launch scout", venue: "Jupiter", logo: "/logos/jupiter.svg", env: "live" as const },
  { id: "prediction-bot", name: "Prediction bot", venue: "Jupiter Predict", logo: "/logos/jupiter.svg", env: "live" as const },
  { id: "arb-watcher", name: "Arb watcher", venue: "Phoenix", logo: "/logos/phoenix.png", env: "test" as const },
];

export const AS_OF_PRESETS = [
  { id: "", label: "Now", banner: "" },
  { id: "2026-12-02T09:00", label: "Yesterday 09:00 WAT", short: "Yesterday 09:00", banner: "Viewing as of Wed 2 Dec, 09:00 WAT. Later cases and outcomes hidden." },
  { id: "2026-12-01T09:00", label: "Tue 1 Dec 09:00 WAT", short: "Tue 1 Dec 09:00", banner: "Viewing as of Tue 1 Dec, 09:00 WAT. 212 later cases, 3 outcomes and 1 rule version hidden." },
];
