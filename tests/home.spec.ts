import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1440])
	test(`home ${width}`, async ({ page }) => {
		await page.setViewportSize({ width, height: 850 });
		await page.goto("/");
		await page.getByRole("button", { name: "How it works" }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.keyboard.press("Escape");
		await page.mouse.move(0, 0);
		await page.locator("main").click({ position: { x: 1, y: 1 } });
		await page.evaluate(() => document.fonts.ready);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBe(width);
		await page.screenshot({
			path: `test-results/home${width}.png`,
			fullPage: true,
		});
		await page.getByText("Duo Booth").click();
		await page.getByText("Back home").click();
		await page.getByText("Solo Booth").click();
		await expect(page.getByRole("heading")).toBeVisible();
	});
