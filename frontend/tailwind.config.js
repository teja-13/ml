/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Sora", "sans-serif"],
      },
      boxShadow: {
        glass: "0 20px 80px rgba(0,0,0,0.35)",
      },
      colors: {
        brand: {
          50: "#edfdf4",
          500: "#2cd39f",
          700: "#138a67",
        },
      },
    },
  },
  plugins: [],
};
