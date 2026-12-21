import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import dotenv from "dotenv";
import svgr from "vite-plugin-svgr";
dotenv.config();

export default defineConfig({
    plugins: [react(), svgr()],
    optimizeDeps: {
        include: ["lodash/debounce"],
    },
    server: {
        port: Number(process.env.PORT) || 5173,
        host: process.env.HOST || "localhost",
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    build: {
        outDir: "dist",
        rollupOptions: {
            output: {
                entryFileNames: "label_tool_assets/script.js",
                chunkFileNames: "label_tool_assets/[name].js",
                assetFileNames: ({ name }) => {
                    if (name?.endsWith(".css")) {
                        return "label_tool_assets/style.css";
                    }
                    return "label_tool_assets/[name][extname]";
                },
            },
        },
    },
});
