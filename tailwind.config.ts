import type { Config } from "tailwindcss";

const config: Config = {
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
          50: "#f2f8f4",
          100: "#e2f2e8",
          200: "#c3e3d0",
          500: "#26875b",
          600: "#1d734c",
          700: "#155b3b",
          800: "#114830",
          900: "#0b2e1f",
        },
        warm: {
          bg: "#f7f4ee",
          card: "#fdfbf7",
          raised: "#efe9df",
          border: "#e4ddd1",
          ink: "#1f1b16",
          secondary: "#5e554a",
          muted: "#7b7266",
        },
        app: {
          bg: "#ffffff",
          rail: "#f3f8f5",
          railBorder: "#e2ece6",
          card: "#ffffff",
          raised: "#f6f7f8",
          border: "#e6e8ec",
          divider: "#ebecef",
          input: "#d5d9e2",
          ink: "#1b1b1b",
          inkHover: "#2f3136",
          secondary: "#4a4e5a",
          muted: "#717684",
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
