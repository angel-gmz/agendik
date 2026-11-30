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
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          500: "#14b8a6",
          600: "#0f766e",
          700: "#115e59",
          800: "#134e4a",
          900: "#042f2e",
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
          bg: "#fafafa",
          card: "#ffffff",
          raised: "#f4f4f5",
          border: "#e5e5e5",
          ink: "#171717",
          secondary: "#525252",
          muted: "#737373",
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
