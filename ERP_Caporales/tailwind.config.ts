import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "rgb(var(--background-rgb) / <alpha-value>)",
        foreground: "rgb(var(--foreground-rgb) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--surface-rgb) / <alpha-value>)",
          muted: "var(--surface-muted)",
        },
        muted: "rgb(var(--muted-rgb) / <alpha-value>)",
        border: "rgb(var(--border-rgb) / <alpha-value>)",
        primary: {
          DEFAULT: "rgb(var(--primary-rgb) / <alpha-value>)",
          hover: "var(--primary-hover)",
          dark: "var(--primary-dark)",
          active: "var(--primary-active)",
          foreground: "var(--primary-foreground)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          hover: "var(--accent-hover)",
          soft: "var(--accent-soft)",
        },
        gold: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          soft: "var(--gold-soft)",
        },
        success: {
          DEFAULT: "rgb(var(--success-rgb) / <alpha-value>)",
          soft: "var(--success-soft)",
          foreground: "var(--success-foreground)",
        },
        wine: "rgb(var(--wine-rgb) / <alpha-value>)",
        danger: {
          DEFAULT: "rgb(var(--danger-rgb) / <alpha-value>)",
          soft: "var(--danger-soft)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 8px 24px rgba(20, 40, 75, 0.08)",
        lift: "inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 24px 50px -28px rgba(20, 40, 75, 0.45)",
        glow: "0 0 0 1px rgba(201, 162, 75, 0.2), 0 24px 65px -32px rgba(20, 40, 75, 0.65)",
        button:
          "inset 0 1px 0 rgba(255, 255, 255, 0.18), inset 0 -2px 0 var(--accent), 0 12px 28px -14px rgba(20, 40, 75, 0.72)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      backgroundImage: {
        mesh: "radial-gradient(900px 600px at 8% -10%, rgba(20,40,75,0.06), transparent 60%), radial-gradient(700px 520px at 100% 0%, rgba(201,162,75,0.12), transparent 55%), radial-gradient(900px 700px at 50% 110%, rgba(122,31,61,0.05), transparent 60%)",
        "primary-glow":
          "linear-gradient(135deg, #14284B 0%, #1C3668 55%, #0E1D38 100%)",
        "gold-line":
          "linear-gradient(90deg, transparent, rgba(201,162,75,0.6), transparent)",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
