import type { Config } from "tailwindcss";

// Anggota 4: ganti warna/font di sini sesuai design system Figma.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
export default config;
