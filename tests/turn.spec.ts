import { test, expect } from "@playwright/test";
import { cloudflareIce } from "../backend/src/turn";
test("TURN only exposes temporary credentials", async () => {
	const relay = {
		urls: [
			"turn:turn.example.org:53",
			"turns:turn.example.org:443?transport=tcp",
		],
		username: "short",
		credential: "temporary",
	};
	const servers = await cloudflareIce(
		"example",
		"server-only",
		async (url, init) => {
			expect(String(url)).toBe(
				"https://rtc.live.cloudflare.com/v1/turn/keys/example/credentials/generate-ice-servers",
			);
			expect(new Headers(init?.headers).get("authorization")).toBe(
				"Bearer server-only",
			);
			expect(init?.body).toBe(JSON.stringify({ ttl: 2100 }));
			return Response.json({
				iceServers: [{ ...relay, token: "server-only" }],
			});
		},
	);
	expect(servers).toEqual([{ ...relay, urls: [relay.urls[1]] }]);
	await expect(
		cloudflareIce(
			"example",
			"server-only",
			async () => new Response(null, { status: 401 }),
		),
	).rejects.toThrow();
	await expect(
		cloudflareIce("example", "server-only", async () =>
			Response.json({ iceServers: [] }),
		),
	).rejects.toThrow();
});
