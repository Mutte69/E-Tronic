import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        "surface-raised": "rgb(var(--c-surface-raised) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        paper: "rgb(var(--c-paper) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        copper: {
          DEFAULT: "rgb(var(--c-copper) / <alpha-value>)",
          bright: "rgb(var(--c-copper-bright) / <alpha-value>)",
          dim: "rgb(var(--c-copper-dim) / <alpha-value>)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      backgroundImage: {
        grid: "linear-gradient(to right, #1B1A18 1px, transparent 1px), linear-gradient(to bottom, #1B1A18 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
};
export default config;
