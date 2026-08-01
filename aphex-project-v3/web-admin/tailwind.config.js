/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6A1FB0",
          dark: "#4A1380",
          light: "#9B5DE5",
        },
        accent: "#C77DFF",
        success: "#2ECC71",
        warning: "#F5A623",
        danger: "#E74C3C",
        info: "#3498DB",
      },
    },
  },
  plugins: [],
}

