import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#0f766e",
          hover: "#115e59",
          soft: "#ccfbf1",
        },
      },
    },
  },
  plugins: [],
};

export default config;
