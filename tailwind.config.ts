import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F4F7FB",
        card: "#FFFFFF",
        ink: "#1B2430",
        muted: "#5E6A78",
        line: "#E3E8EF",
        accent: "#E85D04",
        accentSoft: "#FFF1E6",
        blue: "#1F6FEB",
        blueSoft: "#E8F0FE",
        good: "#0F7A4A",
        goodSoft: "#E7F6EE",
        warn: "#8A5A12",
        warnSoft: "#FFF6E8",
        bad: "#9B2C2C",
        badSoft: "#FDECEC",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-newsreader)", "Georgia", "ui-serif", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(36, 31, 26, 0.04), 0 12px 32px rgba(36, 31, 26, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
