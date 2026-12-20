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
test("cancel, capture, retake and release", async ({ page }) => {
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
	await click("Start over");
	await expect(page.getByRole("img")).toHaveCount(0);
});
