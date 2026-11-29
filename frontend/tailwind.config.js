/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // MONK EYE Narrative Field palette
        me: {
          abyss:  "#080D14",
          ink:    "#101923",
          panel:  "#172330",
          border: "#263544",
          text:   "#E8EEF3",
          muted:  "#9AA9B8",
          cyan:   "#70D6D0",
          amber:  "#E9B66B",
          vermil: "#E47761",
          blue:   "#7C9FCB",
        },
      },
      fontFamily: {
        display: ["Georgia", "Times New Roman", "serif"],
        body: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["Cascadia Code", "Fira Code", "Consolas", "Monaco", "monospace"],
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-in": "fadeIn 0.3s ease forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: 0, transform: "translateY(4px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};
