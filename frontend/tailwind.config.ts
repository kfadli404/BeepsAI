import type { Config } from "tailwindcss";

// Warna & font diambil dari desain Figma (Beeps-Report-Desktop).
// Anggota 4: ubah nilai di sini, seluruh halaman ikut berubah.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#d43127", dark: "#b42318", tint: "#fff0ec", pill: "#fee4e2", dot: "#f04438" },
        success: { DEFAULT: "#067647", sub: "#079455", tint: "#e5f8ef", pill: "#dcfae6" },
        warn: { DEFAULT: "#93370d", sub: "#b54708", tint: "#fff3d4", pill: "#fef0c7" },
        ink: "#191b22",
        muted: "#667085",
        page: "#f8f8f7",
        line: "#eaecf0",
        chip: "#f4f5f6",
      },
      fontFamily: {
        sans: ['"Inter Variable"', "system-ui", "Segoe UI", "Arial", "sans-serif"],
        heading: ['"Space Grotesk Variable"', "system-ui", "Segoe UI", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
