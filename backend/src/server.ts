import { createServer } from "node:http";
import { live } from "./live";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import cors from "cors";
import sharp from "sharp";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import * as store from "./store";
const app = express();
const origin = process.env.WEB_ORIGIN || "http://localhost:5173";
const hours = Number(process.env.RETENTION_HOURS || 24);
if (!(hours > 0 && hours <= 168)) throw Error("Invalid retention");
const secret = () => randomBytes(32).toString("base64url");
const digest = (key: string) => createHash("sha256").update(key).digest("hex");
if (
	process.env.NODE_ENV === "production" &&
	(!origin.startsWith("https://") || new URL(origin).origin !== origin)
)
	throw Error("WEB_ORIGIN must be an exact HTTPS origin");
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.get("/healthz", (_, res) =>
	res.set("Cache-Control", "no-store").json({ ok: true }),
);
app.use(
	cors({ origin }),
	rateLimit({ limit: 180, windowMs: 60000 }),
	(_req, res, next) => {
		res.set("Cache-Control", "no-store");
		next();
	},
);
app.get("/config", (_, res) => {
	res.json({ hours });
});
const write = rateLimit({ limit: 15, windowMs: 60000 });
const body = express.json({ limit: "9mb" });
async function validate(input: unknown) {
	if (!Array.isArray(input) || input.length !== 4) return;
	const frames: string[] = [];
	for (const item of input) {
		if (
			typeof item !== "string" ||
			item.length > 2200000 ||
			!item.startsWith("data:image/jpeg;base64,")
		)
			return;
		try {
			const file = sharp(Buffer.from(item.slice(23), "base64"), {
				limitInputPixels: 1080000,
				failOn: "warning",
			});
			const meta = await file.metadata();
			if (meta.width !== 1200 || meta.height !== 900 || meta.format !== "jpeg")
				return;
			frames.push(
				`data:image/jpeg;base64,${(await file.jpeg({ quality: 94 }).toBuffer()).toString("base64")}`,
			);
		} catch {
			return;
		}
	}
	return frames;
}
app.post("/rooms", write, body, async (req, res) => {
	const frames =
		req.body?.consent === true && (await validate(req.body.photos));
	if (!frames) return res.sendStatus(400);
	const id = randomUUID(),
		owner = secret(),
		guest = secret(),
		expires = Date.now() + hours * 3600000;
	const left = await store.put(frames);
	try {
		await store.create({
			id,
			owner: digest(owner),
			guest: digest(guest),
			expires,
			left,
			right: null,
		});
	} catch (e) {
		await store.discard([left]);
		throw e;
	}
	return res.status(201).json({ id, owner, guest, expires });
});
app.use("/rooms/:id", async (req, res, next) => {
	const match = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/);
	if (
		!match ||
		!/^([0-9a-f]{8}-)([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(req.params.id)
	)
		return res.sendStatus(404);
	const room = await store.find(req.params.id);
	const hash = digest(match[1]);
	if (!room || ![room.owner, room.guest].includes(hash))
		return res.sendStatus(404);
	if (room.expires <= Date.now()) return res.sendStatus(410);
	res.locals = { room, owner: room.owner === hash };
	next();
});
app.get("/rooms/:id", async (_, res) => {
	const { room, owner } = res.locals;
	const [left, right] = room.right
		? await Promise.all([
				store.read(room.left, room.expires),
				store.read(room.right, room.expires),
			])
		: [];
	if (room.right && (!left || !right)) return res.sendStatus(503);
	return res.json({
		owner,
		expires: room.expires,
		photos:
			left && right
				? left.flatMap((p: string, i: number) => [p, right[i]])
				: null,
	});
});
app.post("/rooms/:id", write, body, async (req, res) => {
	const { room, owner } = res.locals;
	if (owner) return res.sendStatus(403);
	if (room.right) return res.sendStatus(409);
	const frames =
		req.body?.consent === true && (await validate(req.body.photos));
	if (!frames) return res.sendStatus(400);
	const key = await store.put(frames);
	try {
		if (await store.complete(room.id, key)) return res.sendStatus(204);
	} catch (e) {
		await store.discard([key]);
		throw e;
	}
	await store.discard([key]);
	return res.sendStatus(409);
});
app.delete("/rooms/:id", async (_, res) => {
	if (!res.locals.owner) return res.sendStatus(403);
	await store.remove(res.locals.room.id);
	return res.sendStatus(204);
});
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
	res.sendStatus([400, 413].includes(err.status) ? err.status : 503);
};
app.use(errorHandler);
setInterval(
	() => store.cleanup().catch(() => console.error("Session cleanup failed")),
	60000,
).unref();
const server = createServer(app);
live(app, server, origin, write, validate);
await store.verifyStorage();
server.listen(
	Number(process.env.PORT || 3001),
	process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
);
