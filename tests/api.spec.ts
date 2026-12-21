import { test as base, expect } from "@playwright/test";
const test = base.extend<{ api: string }>({
	api: async ({ baseURL }, use) =>
		use(
			baseURL === "https://together-apart-blond.vercel.app"
				? "https://together-apart-api.onrender.com"
				: "http://127.0.0.1:3101",
		),
});

test("scoped invitations, validation, concurrent completion and deletion", async ({
	request,
	api,
	page,
}) => {
	const url = `${api}/rooms`;
	const jpeg = (background: string) =>
		page.evaluate((fill) => {
			const c = document.createElement("canvas");
			c.width = 1200;
			c.height = 900;
			const ctx = c.getContext("2d") as CanvasRenderingContext2D;
			ctx.fillStyle = fill;
			ctx.fillRect(0, 0, 1200, 900);
			return c.toDataURL("image/jpeg");
		}, background);
	const data = { consent: true, photos: Array(4).fill(await jpeg("red")) };
	expect(
		(await request.post(url, { data: { ...data, consent: false } })).status(),
	).toBe(400);
	expect(
		(
			await request.post(url, {
				data: { ...data, photos: Array(4).fill("invalid") },
			})
		).status(),
	).toBe(400);
	const { id, guest, owner } = await (await request.post(url, { data })).json();
	const path = `${url}/${id}`;
	const auth = (token: string) => ({
		headers: { Authorization: `Bearer ${token}` },
	});
	try {
		expect((await request.get(path)).status()).toBe(404);
		expect(
			(await (await request.get(path, auth(guest))).json()).photos,
		).toBeNull();
		expect((await request.delete(path, auth(guest))).status()).toBe(403);
		expect((await request.post(path, { ...auth(owner), data })).status()).toBe(
			403,
		);
		data.photos.fill(await jpeg("blue"));
		const finish = async () =>
			(await request.post(path, { ...auth(guest), data })).status();
		expect((await Promise.all([finish(), finish()])).sort()).toEqual([
			204, 409,
		]);
		const result = async (token: string) =>
			(await (await request.get(path, auth(token))).json()).photos;
		const images = await result(owner);
		expect(images).toHaveLength(8);
		expect(images).toEqual(await result(guest));
		expect(images[0]).not.toEqual(images[1]);
		expect(images[0]).toEqual(images[2]);
	} finally {
		expect((await request.delete(path, auth(owner))).status()).toBe(204);
		expect((await request.get(path, auth(guest))).status()).toBe(404);
	}
});

test("public health check discloses no settings", async ({ request, api }) => {
	const response = await request.get(`${api}/healthz`);
	expect(response.status()).toBe(200);
	expect(await response.json()).toEqual({ ok: true });
	expect(response.headers()["cache-control"]).toBe("no-store");
});
