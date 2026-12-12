import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F9F8F6", card: "#FFFFFF", line: "#E5E2DC", ink: "#141413",
        slate2: "#5C5A55", navy: "#0F2342", royal: "#2149C4", gold: "#C59B27", goldsoft: "#F4EBD0",
        warn: "#A33A1F",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
