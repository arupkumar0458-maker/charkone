import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Staff Panel brand palette
        ivory: "#FFF8E8",
        gold: "#FFC629",
        navy: "#101D40",
        brown: "#766B5D",
        // Saffron: brand yellow from the RestoCafe signboard
        saffron: {
          50: "#FFFBEA",
          100: "#FFF1BF",
          200: "#FFE48A",
          300: "#FFD65C",
          400: "#FFC72C",
          500: "#EBAA0C",
          600: "#C48A00",
        },
        // Ink: deep navy from the logo diamond
        ink: {
          950: "#0A1230",
          900: "#0F1B3D",
          800: "#1B2A55",
          700: "#2D3E6E",
          500: "#5C6A92",
          300: "#A9B2CC",
        },
        cream: { 50: "#FFFDF5", 100: "#FFF6D8", 200: "#F6E7B0" },
        chai: { 500: "#7A6F55", 700: "#4A4130" },
        leaf: { 50: "#E6F7EC", 600: "#1B7F3B", 700: "#146430" },
        chili: { 50: "#FDE8E6", 100: "#FAD0CC", 600: "#D93025" },
        sky: { 50: "#E3EBFB", 600: "#2B5DBF" },
      },
      fontFamily: {
        display: ["Fraunces", "Hind Siliguri", "Georgia", "serif"],
        hero: ["Playfair Display", "Hind Siliguri", "Georgia", "serif"],
        script: ["Kaushan Script", "Hind Siliguri", "cursive"],
        sans: ["Inter", "Hind Siliguri", "system-ui", "sans-serif"],
        condensed: ['"Bebas Neue"', '"Arial Narrow"', "sans-serif"],
      },
      borderRadius: { "2xl": "1.25rem", "3xl": "1.75rem" },
      boxShadow: {
        soft: "0 6px 24px -8px rgba(122,74,0,.22)",
        lift: "0 18px 40px -14px rgba(15,27,61,.35)",
        press: "0 4px 0 #D9A514",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        pulseRing: {
          "0%": { boxShadow: "0 0 0 0 rgba(255,199,44,.55)" },
          "100%": { boxShadow: "0 0 0 14px rgba(255,199,44,0)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.4s infinite",
        ring: "pulseRing 1.6s infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
