/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FFFFFF",
        warm: "#F7F5F2",
        maroon: { DEFAULT: "#641F32", deep: "#4E1827" },
        ink: { DEFAULT: "#24211F", soft: "#77716D", faint: "#A39E98" },
        line: "#EAE6E2",
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ["Manrope", "Inter", "sans-serif"],
      },
      transitionTimingFunction: { luxury: "cubic-bezier(0.22, 1, 0.36, 1)" },
    },
  },
  plugins: [],
};
