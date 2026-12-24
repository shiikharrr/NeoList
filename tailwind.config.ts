import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "#080808",
        surface: "#141414",
        elevated: "#202020",
        border: "#333333",
        accent: { DEFAULT: "#FFFFFF", hover: "#E5E5E5" },
        ink: "#FFFFFF",
        muted: "#A3A3A3",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
