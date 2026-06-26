import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "#0b0f14", // Deep charcoal
                surface: "#111827",    // Slightly lighter for cards
                primary: {
                    DEFAULT: "#f59e0b", // Gold/Orange
                    hover: "#fbbf24",
                },
                secondary: "#1f2937",
            },
            backgroundImage: {
                "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
                "gradient-conic":
                    "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
            },
            fontFamily: {
                serif: ['var(--font-serif)', 'Georgia', 'serif'],
                sans: ['var(--font-sans)', 'Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
};
export default config;
