import { test, expect } from "@playwright/test";
import { io } from "socket.io-client";
test("live room limits seats and waits for both people", async ({
	request,
}) => {
	const base = "http://127.0.0.1:3101";
	const { id, owner, guest } = await (
		await request.post(`${base}/live`)
	).json();
	const join = (token: string) =>
		io(base, {
			transports: ["websocket"],
			auth: { id, token },
			reconnection: false,
		});
	const a = join(owner),
		b = join(guest);
	try {
		const configs = await Promise.all(
			[a, b].map((s) => new Promise((resolve) => s.once("joined", resolve))),
		);
		expect(configs).toEqual([
			[{ urls: "stun:127.0.0.1:3478" }],
			[{ urls: "stun:127.0.0.1:3478" }],
		]);
		const third = join(guest);
		await new Promise((resolve) => third.once("unavailable", resolve));
		third.close();
		let count = 0;
		a.on("schedule", () => count++);
		a.emit("ready");
		await new Promise((resolve) => a.emit("clock", resolve));
		expect(count).toBe(0);
		const jobs = [a, b].map(
			(s) =>
				new Promise((resolve) =>
					s.once("schedule", (id, time) => resolve({ id, time })),
				),
		);
		b.emit("ready");
		const [first, second] = await Promise.all(jobs);
		expect(first).toEqual(second);
		expect(count).toBe(1);
		const left = new Promise<void>((resolve) => a.once("left", resolve));
		b.close();
		await left;
	} finally {
		a.close();
		b.close();
	}
});
