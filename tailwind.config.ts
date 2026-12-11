import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        brand: {
          50: "rgb(var(--brand-50) / <alpha-value>)",
          100: "rgb(var(--brand-100) / <alpha-value>)",
          200: "rgb(var(--brand-200) / <alpha-value>)",
          500: "rgb(var(--brand-500) / <alpha-value>)",
          600: "rgb(var(--brand-600) / <alpha-value>)",
          700: "rgb(var(--brand-700) / <alpha-value>)",
          800: "rgb(var(--brand-800) / <alpha-value>)",
          900: "rgb(var(--brand-900) / <alpha-value>)",
        },
        warm: {
          bg: "rgb(var(--warm-bg) / <alpha-value>)",
          card: "rgb(var(--warm-card) / <alpha-value>)",
          raised: "rgb(var(--warm-raised) / <alpha-value>)",
          border: "rgb(var(--warm-border) / <alpha-value>)",
          ink: "rgb(var(--warm-ink) / <alpha-value>)",
          secondary: "rgb(var(--warm-secondary) / <alpha-value>)",
          muted: "rgb(var(--warm-muted) / <alpha-value>)",
        },
        app: {
          bg: "rgb(var(--app-bg) / <alpha-value>)",
          rail: "rgb(var(--app-rail) / <alpha-value>)",
          railBorder: "rgb(var(--app-rail-border) / <alpha-value>)",
          card: "rgb(var(--app-card) / <alpha-value>)",
          raised: "rgb(var(--app-raised) / <alpha-value>)",
          border: "rgb(var(--app-border) / <alpha-value>)",
          divider: "rgb(var(--app-divider) / <alpha-value>)",
          input: "rgb(var(--app-input) / <alpha-value>)",
          ink: "rgb(var(--app-ink) / <alpha-value>)",
          inkHover: "rgb(var(--app-ink-hover) / <alpha-value>)",
          secondary: "rgb(var(--app-secondary) / <alpha-value>)",
          muted: "rgb(var(--app-muted) / <alpha-value>)",
        },
      },
      transitionTimingFunction: {
        unslop: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
