import type { Config } from "tailwindcss";
const config: Config = { darkMode: "class", content: ["./src/**/*.{ts,tsx}"], theme: { extend: { colors: { wf: { red: "#d71920", ink: "#17202a", steel: "#53616f", line: "#d9dee5", mist: "#f4f6f8", amber: "#c57a00", green: "#177245" } }, boxShadow: { panel: "0 1px 2px rgba(23,32,42,.08), 0 8px 24px rgba(23,32,42,.06)" } } }, plugins: [] };
export default config;
