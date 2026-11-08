/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { blush: "#EBCBD3", rosewood: "#A86F7D", cream: "#FFF9F4" }, fontFamily: { sans: ["Inter", "sans-serif"] } } },
  plugins: []
};
