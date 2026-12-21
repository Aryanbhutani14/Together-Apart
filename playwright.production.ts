import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "./tests",
	testMatch: /\/(api|home|camera|webrtc)\.spec\.ts$/,
	workers: 1,
	timeout: 90000,
	expect: { timeout: 20000 },
	use: {
		baseURL: "https://together-apart-blond.vercel.app",
		channel: process.env.CI ? undefined : "msedge",
		trace: "off",
		video: "off",
		screenshot: "off",
	},
});
