import { cloudflareIce } from "./turn";
import type { Server as HttpServer } from "node:http";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { Server, type Socket } from "socket.io";
import type { Express, RequestHandler } from "express";
type Seat = {
	token: string;
	socket?: Socket;
	ready: boolean;
	frames?: string[];
	validating?: string;
};
type Room = {
	servers: RTCIceServer[];
	seats: Seat[];
	run?: string;
	timeout?: NodeJS.Timeout;
};
const rooms = new Map<string, Room>();
function reset(room: Room, event: string) {
	clearTimeout(room.timeout);
	room.run = undefined;
	for (const seat of room.seats) {
		seat.frames = undefined;
		seat.ready = false;
		seat.socket?.emit(event);
	}
}
async function ice() {
	const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env;
	if (TURN_KEY_ID || TURN_KEY_API_TOKEN)
		return cloudflareIce(TURN_KEY_ID || "", TURN_KEY_API_TOKEN || "");
	if (
		process.env.NODE_ENV === "production" &&
		!process.env.STUN_URL &&
		!(process.env.TURN_SECRET && process.env.TURN_URL)
	)
		throw Error("STUN or TURN configuration missing");
	if (Boolean(process.env.TURN_URL) !== Boolean(process.env.TURN_SECRET))
		throw Error("Incomplete TURN configuration");
	const servers: RTCIceServer[] = [];
	if (process.env.STUN_URL) servers.push({ urls: process.env.STUN_URL });
	if (process.env.TURN_URL && process.env.TURN_SECRET) {
		const username = `${Math.ceil(Date.now() / 1000 + 2100)}:${randomUUID()}`;
		servers.push({
			urls: process.env.TURN_URL,
			username,
			credential: createHmac("sha1", process.env.TURN_SECRET)
				.update(username)
				.digest("base64"),
		});
	}
	return servers;
}
export function live(
	app: Express,
	http: HttpServer,
	origin: string,
	limit: RequestHandler,
	validate: (input: unknown) => Promise<string[] | undefined>,
) {
	const io = new Server(http, {
		maxHttpBufferSize: 9500000,
		cors: { origin },
		allowRequest: (req, allow) =>
			allow(null, !req.headers.origin || req.headers.origin === origin),
		transports: ["websocket"],
	});
	app.post("/live", limit, async (_, res) => {
		if (rooms.size >= 100) return res.sendStatus(503);
		const id = randomUUID();
		const seats: Seat[] = Array.from({ length: 2 }, () => ({
			token: randomBytes(32).toString("base64url"),
			ready: false,
		}));
		const servers = await ice();
		if (rooms.size >= 100) return res.sendStatus(503);
		rooms.set(id, { seats, servers });
		setTimeout(() => {
			const room = rooms.get(id);
			if (!room) return;
			rooms.delete(id);
			reset(room, "expired");
			for (const seat of seats) seat.socket?.disconnect();
		}, 1800000).unref();
		return res.json({ id, owner: seats[0].token, guest: seats[1].token });
	});
	io.on("connection", (socket) => {
		const { id, token } = socket.handshake.auth;
		const room = rooms.get(id);
		const seat = room?.seats.find((s) => s.token === token);
		if (!room || !seat || seat.socket) {
			socket.emit("unavailable");
			socket.disconnect();
			return;
		}
		seat.socket = socket;
		const other = room.seats.find((s) => s !== seat) as Seat;
		socket.emit("joined", room.servers);
		if (other.socket) room.seats[0].socket?.emit("offerNow");
		socket.on("clock", (cb) => {
			if (typeof cb === "function") cb(Date.now());
		});
		socket.on("signal", (msg) => {
			if (msg && JSON.stringify(msg).length < 65536)
				other.socket?.emit("signal", msg);
		});
		socket.on("ready", () => {
			if (!rooms.has(id) || room.run || !other.socket) return;
			seat.ready = true;
			if (!other.ready) return;
			room.run = randomUUID();
			const first = Date.now() + 4200;
			for (const s of room.seats) s.socket?.emit("schedule", room.run, first);
			room.timeout = setTimeout(() => reset(room, "cancelled"), 45000);
		});
		socket.on("cancel", () => reset(room, "cancelled"));
		socket.on("frames", async (run, photos) => {
			if (
				!room.run ||
				room.run !== run ||
				seat.frames ||
				seat.validating === run
			)
				return;
			seat.validating = run;
			const frames = await validate(photos).catch(() => undefined);
			if (room.run !== run || seat.frames) return;
			if (!frames) {
				reset(room, "cancelled");
				return;
			}
			seat.frames = frames;
			if (!other.frames) return;
			const [a, b] = room.seats;
			const strip = a.frames?.flatMap((src, i) => [src, b.frames?.[i]]);
			for (const s of room.seats) s.socket?.emit("result", strip);
			clearTimeout(room.timeout);
			room.run = undefined;
			rooms.delete(id);
			for (const s of room.seats) s.frames = undefined;
		});
		socket.on("disconnect", () => {
			seat.socket = undefined;
			if (rooms.has(id)) reset(room, "left");
		});
	});
}
