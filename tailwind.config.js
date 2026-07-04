/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0B0D11",
        surface: "#14171C",
        "surface-raised": "#1A1E24",
        border: {
          DEFAULT: "#23272E",
          strong: "#333944",
        },
        ink: {
          DEFAULT: "#E7E9ED",
          muted: "#8A93A3",
          faint: "#5B6472",
        },
        accent: {
          DEFAULT: "#5B7FFF",
          soft: "rgba(91,127,255,0.12)",
        },
        signal: {
          DEFAULT: "#F5A623",
          soft: "rgba(245,166,35,0.14)",
        },
        danger: {
          DEFAULT: "#F2555A",
          soft: "rgba(242,85,90,0.12)",
        },
        success: {
          DEFAULT: "#34D399",
          soft: "rgba(52,211,153,0.12)",
        },
        typeimage: "#5B8DEF",
        typeaudio: "#B98CFF",
        typetext: "#2DD4BF",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Inter",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "JetBrains Mono",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "Liberation Mono",
          "monospace",
        ],
      },
      keyframes: {
        pulseline: {
          "0%, 100%": { opacity: "0.35" },
          "50%": { opacity: "1" },
        },
        flashrow: {
          "0%": { backgroundColor: "rgba(245,166,35,0.22)" },
          "100%": { backgroundColor: "rgba(245,166,35,0)" },
        },
        blink: {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0" },
        },
        sweep: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        pulseline: "pulseline 1.8s ease-in-out infinite",
        flashrow: "flashrow 900ms ease-out forwards",
        blink: "blink 1s step-start infinite",
        sweep: "sweep 1.8s linear infinite",
      },
    },
  },
  plugins: [],
};
