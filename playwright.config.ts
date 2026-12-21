import { defineConfig } from "@playwright/test";
export default defineConfig({
	use: {
		baseURL: "http://127.0.0.1:4173",
		channel: process.env.CI ? undefined : "msedge",
	},
	webServer: [
		{
			command: "npm run api",
			env: {
				PORT: "3101",
				WEB_ORIGIN: "http://127.0.0.1:4173",
				SUPABASE_URL: "",
				SUPABASE_SECRET_KEY: "",
				NODE_ENV: "test",
				TURN_KEY_ID: "",
				TURN_KEY_API_TOKEN: "",
				TURN_URL: "",
				TURN_SECRET: "",
				STUN_URL: "stun:127.0.0.1:3478",
				SUPABASE_SERVICE_ROLE_KEY: "",
			},
			url: "http://127.0.0.1:3101/config",
		},
		{
			command:
				"vite preview frontend --host 127.0.0.1 --port 4173 --strictPort --bypass-lock",
			env: { TEST_API: "http://127.0.0.1:3101" },
			url: "http://127.0.0.1:4173",
		},
	],
});
