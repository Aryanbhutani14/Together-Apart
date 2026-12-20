import tailwind from "@tailwindcss/vite";
import { defineConfig } from "vite";
export default defineConfig({
	plugins: [tailwind()],
	envDir: "..",
	server: {
		proxy: {
			"/api": {
				target: process.env.TEST_API || "http://127.0.0.1:3001",
				ws: true,
				rewrite: (path) => path.replace(/^\/api/, ""),
			},
		},
	},
});
