/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      colors: {
        paper: "#FAFAFA",
        ink: "#111827",
        muted: "#4B5563",
        line: "#E5E7EB",
        accent: { DEFAULT: "#3730A3", soft: "#EEF2FF", dark: "#2E2784" },
      },
      letterSpacing: { tightest: "-0.035em" },
    },
  },
  plugins: [],
};
