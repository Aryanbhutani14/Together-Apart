import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
export type Room = {
	id: string;
	owner: string;
	guest: string;
	expires: number;
	left: string;
	right: string | null;
};
const { SUPABASE_URL } = process.env;
const SUPABASE_SERVICE_ROLE_KEY =
	process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const db =
	SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
		? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
				auth: { persistSession: false },
			})
		: null;
if (
	!db &&
	(process.env.NODE_ENV === "production" ||
		SUPABASE_URL ||
		SUPABASE_SERVICE_ROLE_KEY)
)
	throw Error("Configure both Supabase variables");
const bucket = db?.storage.from("duo-private");
const sessions = new Map<string, Room>();
const objects = new Map<string, string[]>();
export async function put(frames: string[]) {
	const key = `${randomUUID()}.json`;
	if (!bucket) {
		objects.set(key, frames);
		return key;
	}
	const { error } = await bucket.upload(
		key,
		Buffer.from(JSON.stringify(frames)),
		{ contentType: "application/json" },
	);
	if (error) throw error;
	return key;
}
export async function read(key: string, expires: number) {
	if (!bucket) return objects.get(key);
	const seconds = Math.min(60, Math.floor((expires - Date.now()) / 1000));
	if (seconds < 1) throw Error("Expired");
	const { data, error } = await bucket.createSignedUrl(key, seconds);
	if (error) throw error;
	const result = await fetch(data.signedUrl);
	if (!result.ok) throw Error("Unavailable");
	return result.json() as Promise<string[]>;
}
export async function discard(keys: string[]) {
	if (!bucket) {
		for (const key of keys) objects.delete(key);
		return;
	}
	const { error } = await bucket.remove(keys);
	if (error) throw error;
}
export async function create(room: Room) {
	if (!db) {
		sessions.set(room.id, room);
		return;
	}
	await db.from("duo_sessions").insert(room).throwOnError();
}
export async function find(id: string): Promise<Room | null> {
	if (!db) return sessions.get(id) ?? null;
	return (
		await db
			.from("duo_sessions")
			.select()
			.eq("id", id)
			.maybeSingle()
			.throwOnError()
	).data as Room | null;
}
export async function complete(id: string, right: string) {
	if (!db) {
		const room = sessions.get(id);
		if (!room || room.right || room.expires <= Date.now()) return false;
		room.right = right;
		return true;
	}
	return !!(
		await db
			.from("duo_sessions")
			.update({ right })
			.eq("id", id)
			.is("right", null)
			.gt("expires", Date.now())
			.select("id")
			.maybeSingle()
			.throwOnError()
	).data;
}
export async function remove(id: string) {
	if (!db) {
		const room = sessions.get(id);
		sessions.delete(id);
		if (room) await discard([room.left, ...(room.right ? [room.right] : [])]);
		return;
	}
	const room = (
		await db
			.from("duo_sessions")
			.update({ expires: 0 })
			.eq("id", id)
			.select()
			.maybeSingle()
			.throwOnError()
	).data;
	if (!room) return;
	await discard([room.left, ...(room.right ? [room.right] : [])]);
	await db.from("duo_sessions").delete().eq("id", id).throwOnError();
}
export async function cleanup() {
	const expired = db
		? (
				await db
					.from("duo_sessions")
					.select("id")
					.lte("expires", Date.now())
					.limit(100)
					.throwOnError()
			).data
		: [...sessions.values()].filter((r) => r.expires <= Date.now());
	for (const { id } of expired) await remove(id);
}

export async function verifyStorage() {
	if (!db) return;
	const { data, error } = await db.storage.getBucket("duo-private");
	if (error || !data || data.public !== false)
		throw Error("A private duo-private bucket is required");
	await db
		.from("duo_sessions")
		.select("id,owner,guest,expires,left,right")
		.limit(0)
		.throwOnError();
}
