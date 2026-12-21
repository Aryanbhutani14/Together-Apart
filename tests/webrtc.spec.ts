import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("live cameras connect, cancel, synchronize and save identical PNGs", async ({
	page,
	browser,
}) => {
	test.setTimeout(95000);
	const friend = await browser.newPage();
	await friend.setViewportSize({ width: 390, height: 844 });
	const pair = [page, friend];
	for (const [index, p] of pair.entries()) {
		await p.route("**/fixture.png", (route) =>
			route.fulfill({ path: "frontend/src/frames.png" }),
		);
		await p.addInitScript((index) => {
			const now = Date.now;
			Date.now = () => now() + index * 90000;
			const original = HTMLCanvasElement.prototype.toDataURL;
			HTMLCanvasElement.prototype.toDataURL = function (...args) {
				if (this.width === 1200) performance.mark("capture");
				return original.apply(this, args);
			};
			navigator.mediaDevices.getUserMedia = async (options) => {
				if (options?.audio !== false) throw Error("Unexpected audio");
				const img = new Image();
				img.src = "/fixture.png";
				await img.decode();
				const c = document.createElement("canvas");
				c.width = 640;
				c.height = 480;
				const ctx = c.getContext("2d") as CanvasRenderingContext2D;
				const stream = c.captureStream(12);
				const start = Date.now();
				const timer = setInterval(() => {
					if (!stream.active) {
						clearInterval(timer);
						return;
					}
					ctx.drawImage(
						img,
						index * 512,
						(Math.floor((Date.now() - start) / 4000) % 4) * 384,
						512,
						384,
						0,
						0,
						640,
						480,
					);
				}, 80);
				return stream;
			};
		}, index);
	}
	await page.goto("/");
	await page.getByText("Duo Booth").click();
	await page.getByText("Create live room").click();
	await friend.goto(await page.getByLabel("Invite your friend").inputValue());
	const both = (label: string) =>
		Promise.all(pair.map((p) => p.getByText(label, { exact: true }).click()));
	await both("Join with camera");
	for (const p of pair)
		await expect(p.getByRole("status")).toHaveText("Both cameras connected.", {
			timeout: 15000,
		});
	await friend.getByText("Leave room").click();
	await expect(page.getByRole("status")).toContainText("Disconnected");
	await both("Join with camera");
	for (const p of pair)
		await expect(p.getByRole("status")).toHaveText("Both cameras connected.", {
			timeout: 15000,
		});
	const ready = "Ready to capture and share";
	await both(ready);
	await expect(page.getByRole("status")).toContainText("Shot 1");
	await page.getByText("Cancel countdown").click();
	for (const p of pair)
		await expect(p.getByRole("status")).toContainText("Cancelled");
	await both(ready);
	await expect(page.getByRole("status")).toContainText("Shot 1");
	await page.screenshot({
		path: "test-results/live.png",
		fullPage: true,
	});
	await friend.screenshot({
		path: "test-results/mobile-live.png",
		fullPage: true,
	});
	expect(
		await friend.evaluate(() => document.documentElement.scrollWidth),
	).toBe(390);
	const files = await Promise.all(
		pair.map(async (p) => {
			const link = p.getByText("Download PNG");
			await expect(link).toBeVisible({ timeout: 40000 });
			const file = p.waitForEvent("download");
			await link.click();
			return readFileSync(await (await file).path());
		}),
	);
	const times = await Promise.all(
		pair.map((p) =>
			p.evaluate(() =>
				performance
					.getEntriesByName("capture")
					.map((t) => performance.timeOrigin + t.startTime),
			),
		),
	);
	for (const t of times) expect(t).toHaveLength(4);
	const skew = times[0].map((t, i) => Math.abs(t - times[1][i]));
	console.log("Capture differences (ms)", skew);
	expect(Math.max(...skew)).toBeLessThan(600);
	expect(files[0].equals(files[1])).toBeTruthy();
	expect([files[0].readUInt32BE(16), files[0].readUInt32BE(20)]).toEqual([
		2560, 3840,
	]);
	await page.screenshot({ path: "test-results/result.png", fullPage: true });
	await friend.close();
});
