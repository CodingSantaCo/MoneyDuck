import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17201c",
        fern: "#2f7d5b",
        mint: "#dff4ea",
        honey: "#f6c453",
        clay: "#c66a3d",
        paper: "#f8f7f2",
      },
      boxShadow: {
        soft: "0 18px 45px rgba(23, 32, 28, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
