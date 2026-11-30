/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Primary brand red (matches the original rose-800 look)
        brand: {
          50: "#fff1f2",
          100: "#ffe4e6",
          200: "#fecdd3",
          300: "#fda4af",
          500: "#e11d48",
          600: "#be123c",
          700: "#a3133a",
          800: "#8c1135",
          900: "#6f0f2b",
        },
        // Warm page background
        cream: {
          DEFAULT: "#fbf7f2",
          100: "#f6efe6",
          200: "#ece1d3",
        },
        ink: {
          DEFAULT: "#1f1a17",
          muted: "#6b625b",
          faint: "#9c938b",
        },
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ['"Fraunces"', "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(31,26,23,0.06), 0 1px 3px rgba(31,26,23,0.08)",
        lift: "0 8px 24px -8px rgba(31,26,23,0.18)",
        nav: "0 -1px 0 rgba(31,26,23,0.06), 0 -4px 16px rgba(31,26,23,0.06)",
      },
      animation: {
        "pulse-once": "pulse-once 1.2s ease-out 1",
        "spin-slow": "spin 2s linear infinite",
        "fade-in": "fade-in 0.25s ease-out both",
        "slide-up": "slide-up 0.3s cubic-bezier(0.32,0.72,0,1) both",
      },
      keyframes: {
        "pulse-once": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.4 },
        },
        "fade-in": {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
        "slide-up": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};
