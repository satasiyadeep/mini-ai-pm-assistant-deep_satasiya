import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        priorityHigh: "#dc2626",
        priorityMedium: "#d97706",
        priorityLow: "#16a34a",
      },
    },
  },
  plugins: [],
};

export default config;
