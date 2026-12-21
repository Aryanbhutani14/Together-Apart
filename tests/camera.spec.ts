import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
test("permission failure and explicit request", async ({ page }) => {
	await page.addInitScript(() => {
		navigator.mediaDevices.getUserMedia = async () => {
			throw new DOMException("denied", "NotAllowedError");
		};
	});
	await page.goto("/");
	await page.getByText("Solo Booth").click();
	await expect(page.getByRole("alert")).toBeHidden();
	await page.getByText("Enable camera").click();
	await expect(page.getByRole("alert")).toContainText("denied");
});
async function mockCamera(page: Page) {
	await page.addInitScript(() => {
		navigator.mediaDevices.getUserMedia = async () => {
			const c = document.createElement("canvas");
			c.width = 640;
			c.height = 480;
			const ctx = c.getContext("2d") as CanvasRenderingContext2D;
			const stream = c.captureStream(10);
			ctx.fillStyle = "red";
			ctx.fillRect(0, 0, 320, 480);
			ctx.fillStyle = "blue";
			ctx.fillRect(320, 0, 320, 480);
			return stream;
		};
		navigator.mediaDevices.enumerateDevices = async () => [];
	});
}
test("cancel, capture, retake and release", async ({ page }) => {
	await mockCamera(page);
	await page.goto("/");
	await page.clock.install();
	const click = (label: string) =>
		page.getByRole("button", { name: label, exact: true }).click();
	await click("Solo Booth");
	await click("Enable camera");
	await click("Start countdown");
	await expect(page.getByRole("status")).toHaveText("3");
	await click("Cancel");
	const released = () =>
		page
			.locator("video")
			.evaluate(
				(v) =>
					((v as HTMLVideoElement).srcObject as MediaStream).active === false,
			);
	expect(await released()).toBeTruthy();
	await click("Enable camera");
	await click("Start countdown");
	await page.clock.runFor(14000);
	await expect(page.getByRole("img")).toHaveCount(4);
	expect(await released()).toBeTruthy();
	await click("Retake frame 2");
	await click("Retake shot 2");
	await page.clock.runFor(3500);
	expect(await released()).toBeTruthy();
	await expect(page.getByRole("img")).toHaveCount(4);
	await expect(page.getByText("Download PNG")).toBeVisible();
	const pixel = () =>
		page
			.locator("canvas")
			.evaluate((c) =>
				Array.from(
					(c as HTMLCanvasElement)
						.getContext("2d")
						?.getImageData(100, 100, 1, 1).data ?? [],
				),
			);
	expect((await pixel())[2]).toBeGreaterThan(240);
	for (const name of ["Sepia", "Vintage", "Monochrome"]) {
		await page.getByLabel("Filter").selectOption(name);
		await expect(page.getByText("Download PNG")).toBeVisible();
	}
	const [r, g, b] = await pixel();
	expect([g, b]).toEqual([r, r]);
	await page.getByLabel("Caption").fill("Together");
	await page.getByLabel("Frame color").selectOption("#d5a6a0");
	await page.getByLabel("Add today").check();
	const download = page.waitForEvent("download");
	await page.getByText("Download PNG").click();
	const bytes = readFileSync(await (await download).path());
	expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
	expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
		1320, 4000,
	]);
	await click("Start over");
	await expect(page.getByRole("img")).toHaveCount(0);
});

test("two browsers finish the same invitation", async ({ page, browser }) => {
	test.setTimeout(60000);
	const guest = await browser.newPage();
	for (const p of [page, guest]) {
		await mockCamera(p);
		await p.clock.install();
	}
	await page.goto("/");
	await page.getByText("Duo Booth").click();
	await page.getByText("Start a strip").click();
	async function upload(p: Page, action: string) {
		await p.getByText("Enable camera").click();
		await p.getByText("Start countdown").click();
		await p.clock.runFor(14000);
		await expect(p.getByText(action)).toBeDisabled();
		await p.getByRole("checkbox").check();
		await p.getByText(action).click();
	}
	await upload(page, "Create invitation");
	const url = await page.getByLabel("Share this invitation").inputValue();
	expect(url).not.toContain(page.url().split("/").at(-2));
	try {
		await guest.goto(url);
		await upload(guest, "Complete strip");
		await expect(guest.getByText("Download PNG")).toBeVisible({
			timeout: 12000,
		});
		await page.clock.runFor(6000);
		await expect(page.getByText("Download PNG")).toBeVisible({
			timeout: 12000,
		});
		for (const p of [page, guest]) {
			await expect(p.locator("canvas")).toHaveAttribute("width", "2560");
			await expect(p.locator("canvas")).toHaveAttribute("height", "3840");
		}
	} finally {
		page.once("dialog", (d) => d.accept());
		const deleted = page.waitForResponse(
			(r) => r.request().method() === "DELETE" && r.url().includes("/rooms/"),
		);
		await page.getByText("Delete strip").click();
		expect((await deleted).status()).toBe(204);
		await guest.close();
	}
});
