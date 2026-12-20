import { useEffect, useState } from "react";
import { Booth } from "./Booth";
import { Strip } from "./Strip";
export const api = import.meta.env.VITE_API_URL || "/api";
type Result = { owner: boolean; expires: number; photos: string[] | null };
function Copy({ label, url }: { label: string; url: string }) {
	const [message, set] = useState("");
	return (
		<div className="my-4">
			<label>
				{label}
				<input
					type="text"
					readOnly
					value={url}
					onFocus={(e) => e.currentTarget.select()}
				/>
			</label>
			<button
				type="button"
				className="primary"
				onClick={async () => {
					try {
						await navigator.clipboard.writeText(url);
						set("Copied");
					} catch {
						set("Select the link and copy manually");
					}
				}}
			>
				{message || "Copy link"}
			</button>
		</div>
	);
}
export function Duo() {
	const [hash, update] = useState(location.hash);
	const [, id, token, invite] = hash.split("/");
	const [room, show] = useState<Result | null>(null);
	const [hours, retain] = useState(0);
	const [started, start] = useState(false);
	const [busy, lock] = useState(false);
	const [error, fail] = useState("");
	const [consent, agree] = useState(false);
	const [revision, reload] = useState(0);
	const base = `${location.origin + location.pathname}#duo/`;
	const endpoint = `${api}/rooms${id ? `/${id}` : ""}`;
	const headers = { Authorization: `Bearer ${token}` };
	useEffect(() => {
		let active = true;
		let timer: number;
		async function refresh() {
			try {
				const r = await fetch(
					id ? endpoint : `${api}/config`,
					id ? { headers: { Authorization: `Bearer ${token}` } } : {},
				);
				if (!active) return;
				if (!r.ok) {
					fail(
						[404, 410].includes(r.status)
							? "This invitation expired, was deleted or is invalid."
							: "Booth unavailable. Please retry.",
					);
					show(null);
					return;
				}
				const data = await r.json();
				if (!active) return;
				if (!id) retain(data.hours);
				else {
					show(data);
					if (data.owner && !data.photos)
						timer = window.setTimeout(refresh, 5000);
				}
			} catch {
				if (active) fail("Could not reach Duo Booth. Check your connection.");
			}
		}
		if (!hash || /^#duo\/[a-f0-9-]{36}\/[\w-]{43}(\/[\w-]{43})?$/.test(hash)) {
			if (revision >= 0) refresh();
		} else fail("Invalid invitation.");
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [hash, id, endpoint, token, revision]);
	async function send(photos: string[]) {
		if (!consent || busy) return;
		lock(true);
		fail("");
		try {
			const r = await fetch(endpoint, {
				method: "POST",
				headers: { "Content-Type": "application/json", ...(id ? headers : {}) },
				body: JSON.stringify({ photos, consent }),
			});
			if (r.status === 409) {
				reload((v) => v + 1);
				return;
			}
			if (!r.ok) throw Error();
			if (!id) {
				const data = await r.json();
				history.replaceState(
					null,
					"",
					`${base + data.id}/${data.owner}/${data.guest}`,
				);
				update(location.hash);
			}
			reload((v) => v + 1);
		} catch {
			fail("Upload failed. Check the link and retry.");
		} finally {
			lock(false);
		}
	}
	if (!hash && !started)
		return (
			<>
				<h3 className="text-2xl mt-6">Finish My Frame</h3>
				<p>
					Take four photos now. Send a private link so a friend can add theirs
					later, side by side.
				</p>
				<button type="button" className="primary" onClick={() => start(true)}>
					Start a strip
				</button>
				<p>Live Booth is coming soon.</p>
			</>
		);
	return (
		<>
			{error && (
				<div role="alert">
					{error}
					<button
						type="button"
						onClick={() => {
							fail("");
							reload((v) => v + 1);
						}}
					>
						Retry
					</button>
				</div>
			)}
			{room?.photos ? (
				<>
					<p>Your strip is ready.</p>
					<Strip duo photos={room.photos} />
				</>
			) : room?.owner ? (
				<>
					<p>
						Waiting for your friend. Anyone with the invitation can finish and
						view this strip.
					</p>
					{invite && (
						<Copy
							label="Share this invitation"
							url={`${base + id}/${invite}`}
						/>
					)}
					<Copy
						label="Save your private owner link. Keep it secret."
						url={location.href}
					/>
				</>
			) : (!id && hours > 0) || room ? (
				<>
					<p>
						{id
							? "Add your four photos on the right."
							: "Your four photos will go on the left."}{" "}
						Photos are shared with both link holders{" "}
						{room
							? `until ${new Date(room.expires).toLocaleString()}`
							: `for up to ${hours} hours`}
						.
					</p>
					<Booth
						finish={(photos) => (
							<>
								<label>
									<input
										type="checkbox"
										checked={consent}
										onChange={(e) => agree(e.target.checked)}
									/>{" "}
									I agree to upload and share these four photos.
								</label>
								<button
									type="button"
									className="primary mt-4"
									disabled={!consent || busy}
									onClick={() => send(photos)}
								>
									{busy
										? "Uploading…"
										: id
											? "Complete strip"
											: "Create invitation"}
								</button>
							</>
						)}
					/>
				</>
			) : (
				!error && <p>Opening booth…</p>
			)}
			{room && <p>Expires {new Date(room.expires).toLocaleString()}</p>}
			{room?.owner && (
				<button
					type="button"
					onClick={async () => {
						if (!confirm("Delete this strip for both people?")) return;
						try {
							const r = await fetch(endpoint, { headers, method: "DELETE" });
							if (!r.ok) throw Error();
							history.replaceState(null, "", location.pathname);
							location.reload();
						} catch {
							fail("Deletion failed. Please retry.");
						}
					}}
				>
					Delete strip
				</button>
			)}
		</>
	);
}
