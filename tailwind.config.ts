import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          950: "#080b10",
          900: "#0d1117",
          850: "#111720",
          800: "#161d27",
          700: "#202a37",
        },
      },
      boxShadow: {
        panel: "0 18px 60px rgba(0, 0, 0, 0.32)",
      },
    },
  },
  plugins: [],
};

export default config;
