import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "rgb(var(--rgb-ivory) / <alpha-value>)",
        sand: "rgb(var(--rgb-sand) / <alpha-value>)",
        sandBorder: "rgb(var(--rgb-sand-border) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        inkMuted: "rgb(var(--rgb-ink-muted) / <alpha-value>)",
        gold: "rgb(var(--rgb-gold) / <alpha-value>)",
        goldLight: "rgb(var(--rgb-gold-light) / <alpha-value>)",
        goldDark: "rgb(var(--rgb-gold-dark) / <alpha-value>)",
      },
      fontFamily: {
        serif: ["var(--font-cormorant)", "Georgia", "serif"],
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
