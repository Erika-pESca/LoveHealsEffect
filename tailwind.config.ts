import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Nueva Paleta Oficial — Love Heals Effect ("Color as Emotion")
        "brand-purple": "#4c0eb3",
        "brand-purple-dark": "#380987",
        "brand-purple-soft": "#F3EEFC",
        "brand-blue": "#0e32f0",
        "brand-blue-dark": "#0a24b8",
        "brand-blue-soft": "#EEF2FF",
        "brand-rose": "#ec3657",
        "brand-rose-dark": "#c42342",
        "brand-rose-soft": "#FDECEF",
        "brand-gold": "#ffd700",
        "brand-gold-dark": "#7A5D00",
        "brand-gold-soft": "#FFFBEB",

        // Tokens semánticos mapeados a la nueva identidad
        "veranda-blue": "#0e32f0",
        "lagoon-deep": "#4c0eb3",
        "sky-cloud": "#C8C2DC",
        "lychee": "#F3EEFC",
        "blush-sand": "#FDECEF",
        "melon": "#F7B7C4",
        "sunset-coral": "#ffd700",
        "cupid-pink": "#ec3657",

        // Colores base de lectura y armonía
        cream: "#FAF8F5",
        espresso: "#1E192B",
        "rose-brand": "#ec3657",
        "rose-soft": "#FDECEF",
        "rose-dark": "#c42342",
        sage: "#0e32f0",
        "sage-light": "#EEF2FF",
        "sage-dark": "#4c0eb3",
        primary: "#4c0eb3",
        "primary-container": "#E5DAFA",
        "primary-fixed": "#F3EEFC",
        secondary: "#ec3657",
        "secondary-container": "#FDECEF",
        tertiary: "#0e32f0",
        "tertiary-dark": "#0a24b8",
        "tertiary-fixed": "#EEF2FF",
        background: "#FCFBF7",
        surface: "#FAF8F5",
        "surface-container": "#F3EEFC",
        "surface-container-low": "#F6F5FB",
        "surface-container-lowest": "#ffffff",
        "on-surface": "#1E192B",
        "on-surface-variant": "#4E4761",
      },
      fontFamily: {
        // Sistema tipográfico oficial: Lora (Títulos) + Lato (Cuerpo y UI)
        sans: ["var(--font-lato)", "Lato", "system-ui", "sans-serif"],
        serif: ["var(--font-lora)", "Lora", "Georgia", "serif"],
        mono: ["var(--font-lato)", "Lato", "system-ui", "sans-serif"],
      },
      animation: {
        marquee: "marquee 30s linear infinite",
        "sheet-up": "sheetUp 0.28s ease-out",
        "fade-in": "fadeIn 0.35s ease-out both",
        breathe: "breathe 8s ease-in-out infinite",
        wave: "wave 1.1s ease-in-out infinite",
        pop: "pop 0.3s ease-out",
      },
      keyframes: {
        sheetUp: {
          "0%": { transform: "translateY(40px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        breathe: {
          "0%, 100%": { transform: "scale(0.78)" },
          "50%": { transform: "scale(1.12)" },
        },
        wave: {
          "0%, 100%": { transform: "scaleY(0.35)" },
          "50%": { transform: "scaleY(1)" },
        },
        pop: {
          "0%": { transform: "scale(0.9)" },
          "60%": { transform: "scale(1.08)" },
          "100%": { transform: "scale(1)" },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
