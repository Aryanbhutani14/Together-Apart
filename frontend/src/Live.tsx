import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { snap } from "./Booth";
import { Strip } from "./Strip";
import { Copy, api } from "./shared";

export function Live() {
	const [, id, token, invite] = location.hash.split("/");
	const local = useRef<HTMLVideoElement>(null);
	const remote = useRef<HTMLVideoElement>(null);
	const session = useRef<Socket | null>(null);
	const consent = useRef(false);
	const [attempt, join] = useState(0);
	const [online, connect] = useState(false);
	const [ready, mark] = useState(false);
	const [message, say] = useState(
		"Join when you’re ready to share your camera.",
	);
	const [photos, save] = useState<string[]>([]);
	useEffect(() => {
		if (!attempt) return;
		let submitted = false;
		let ended = false,
			stream: MediaStream | undefined,
			pc: RTCPeerConnection | undefined,
			socket: Socket | undefined;
		let timeout = 0,
			timer = 0,
			offset = 0,
			latency = Infinity;
		function reset() {
			submitted = false;
			clearInterval(timer);
			mark(false);
			consent.current = false;
		}
		function finish(text: string) {
			if (ended) return;
			ended = true;
			clearTimeout(timeout);
			reset();
			session.current = null;
			socket?.disconnect();
			pc?.close();
			if (local.current) local.current.srcObject = null;
			if (remote.current) remote.current.srcObject = null;
			for (const t of stream?.getTracks() ?? []) t.stop();
			connect(false);
			join(0);
			say(text);
		}
		function cancel() {
			socket?.emit("cancel");
			reset();
			say("Session paused. Both people must be ready again.");
		}
		function leave() {
			finish("Disconnected. Rejoin to try again.");
		}
		function hidden() {
			if (document.hidden && consent.current && !submitted) cancel();
		}
		async function begin() {
			try {
				stream = await navigator.mediaDevices.getUserMedia({
					audio: false,
					video: { width: { ideal: 1600 }, height: { ideal: 1200 } },
				});
				if (ended || !local.current) {
					for (const t of stream.getTracks()) t.stop();
					return;
				}
				local.current.srcObject = stream;
				stream.getVideoTracks()[0].onended = leave;
				await local.current.play();
				if (ended) return;
				say("Waiting for your friend…");
				const s = io(api === "/api" ? location.origin : api, {
					path: api === "/api" ? "/api/socket.io" : "/socket.io",
					transports: ["websocket"],
					auth: { id, token },
					reconnection: false,
				});
				socket = s;
				session.current = s;
				s.on("connect_error", leave);
				s.on("disconnect", leave);
				s.on("expired", () => finish("This room has expired."));
				s.on("unavailable", () => finish("Room full, finished or expired."));
				s.on("left", leave);
				s.on("cancelled", () => {
					reset();
					say("Cancelled. Both people must be ready again.");
				});
				s.on("joined", (iceServers: RTCIceServer[]) => {
					try {
						const peer = new RTCPeerConnection({ iceServers });
						pc = peer;
						for (const track of stream?.getTracks() ?? [])
							peer.addTrack(track, stream as MediaStream);
						peer.onicecandidate = (e) => {
							if (e.candidate)
								s.emit("signal", { candidate: e.candidate.toJSON() });
						};
						peer.onconnectionstatechange = () => {
							if (ended || submitted) return;
							if (["failed", "disconnected"].includes(peer.connectionState))
								leave();
						};
						peer.ontrack = (e) => {
							if (!remote.current) return;
							remote.current.srcObject = e.streams[0];
							remote.current
								.play()
								.then(() => {
									if (!ended) {
										clearTimeout(timeout);
										connect(true);
										say("Both cameras connected.");
									}
								})
								.catch(leave);
						};
						for (let i = 0; i < 5; i++) {
							const start = Date.now();
							s.emit("clock", (server: number) => {
								const delay = Date.now() - start;
								if (delay < latency) {
									latency = delay;
									offset = server - start - delay / 2;
								}
							});
						}
						const candidates: RTCIceCandidateInit[] = [];
						function watch() {
							clearTimeout(timeout);
							timeout = window.setTimeout(
								() =>
									finish(
										"Video connection timed out. Try another network or use Finish My Frame.",
									),
								25000,
							);
						}
						s.on("offerNow", async () => {
							watch();
							try {
								await peer.setLocalDescription(await peer.createOffer());
								s.emit("signal", { description: peer.localDescription });
							} catch {
								leave();
							}
						});
						s.on("signal", async ({ description, candidate }) => {
							try {
								if (candidate) {
									if (peer.remoteDescription)
										await peer.addIceCandidate(candidate);
									else candidates.push(candidate);
									return;
								}
								if (description.type === "offer") watch();
								await peer.setRemoteDescription(description);
								for (const ice of candidates.splice(0))
									await peer.addIceCandidate(ice);
								if (description.type === "offer") {
									await peer.setLocalDescription(await peer.createAnswer());
									s.emit("signal", { description: peer.localDescription });
								}
							} catch {
								leave();
							}
						});
					} catch {
						finish("Could not configure video. Check the room server.");
					}
				});
				s.on("schedule", (run: string, first: number) => {
					if (
						!consent.current ||
						!Number.isFinite(latency) ||
						document.hidden
					) {
						cancel();
						return;
					}
					const frames: string[] = [];
					timer = window.setInterval(() => {
						const remaining =
							first + frames.length * 4000 - Date.now() - offset;
						if (remaining > 3000) {
							say(
								frames.length ? `Shot ${frames.length} saved ✓` : "Get ready…",
							);
							return;
						}
						if (remaining > 0) {
							say(
								`Shot ${frames.length + 1} of 4 · ${Math.min(3, Math.ceil(remaining / 1000))}`,
							);
							return;
						}
						if (
							!consent.current ||
							remaining < -600 ||
							!local.current ||
							document.hidden ||
							stream?.getVideoTracks()[0].muted
						) {
							cancel();
							return;
						}
						try {
							frames.push(snap(local.current));
						} catch {
							cancel();
							return;
						}
						if (frames.length === 4) {
							clearInterval(timer);
							say("Finishing your strip…");
							submitted = true;
							s.emit("frames", run, frames);
						}
					}, 40);
				});
				s.on("result", (images: string[]) => {
					if (!consent.current || ended || !submitted) return;
					save(images);
					finish("Your strip is ready.");
				});
			} catch {
				finish("Camera unavailable. Check camera permissions and HTTPS.");
			}
		}
		begin();
		window.addEventListener("pagehide", leave);
		document.addEventListener("visibilitychange", hidden);
		return () => {
			window.removeEventListener("pagehide", leave);
			document.removeEventListener("visibilitychange", hidden);
			leave();
		};
	}, [attempt, id, token]);
	if (photos.length)
		return (
			<div className="finished">
				<Strip duo photos={photos} />
			</div>
		);
	return (
		<div className="live">
			<div className="stage">
				<div className="grid grid-cols-2 gap-3">
					<div className="view">
						<video ref={local} muted playsInline aria-label="You" />
						<span>You</span>
					</div>
					<div className="view">
						<video ref={remote} muted playsInline aria-label="Friend" />
						<span>Friend</span>
					</div>
				</div>
				<p role="status">{message}</p>
				{!attempt ? (
					<button type="button" className="primary" onClick={() => join(1)}>
						Join with camera
					</button>
				) : (
					<div className="actions">
						{online && message !== "Finishing your strip…" && (
							<button
								type="button"
								className="primary"
								onClick={() => {
									if (ready) {
										session.current?.emit("cancel");
										consent.current = false;
										mark(false);
										return;
									}
									consent.current = true;
									mark(true);
									say("Waiting for both people to be ready…");
									session.current?.emit("ready");
								}}
							>
								{ready ? "Cancel countdown" : "Ready to capture and share"}
							</button>
						)}
						<button type="button" onClick={() => join(0)}>
							Leave room
						</button>
					</div>
				)}
			</div>
			<aside>
				<h3>Two places, four shots</h3>
				<p>
					Video only. Both people must be ready to share four photos through the
					server. Network delays can affect timing.
				</p>
				{invite && !online && (
					<Copy
						label="Invite your friend"
						url={`${location.origin + location.pathname}#live/${id}/${invite}`}
					/>
				)}
				{online && (
					<p>
						Both cameras are connected. Keep this tab open until the strip
						appears.
					</p>
				)}
				<small>Rooms expire after 30 minutes.</small>
			</aside>
		</div>
	);
}
