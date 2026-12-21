import { Strip } from "./Strip";
import "./booth.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

export function snap(video: HTMLVideoElement) {
	if (video.readyState < 2 || !video.videoWidth) throw Error();
	const canvas = document.createElement("canvas");
	canvas.width = 1200;
	canvas.height = 900;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw Error();
	const scale = Math.max(1200 / video.videoWidth, 900 / video.videoHeight);
	const w = video.videoWidth * scale,
		h = video.videoHeight * scale;
	ctx.translate(1200, 0);
	ctx.scale(-1, 1);
	ctx.drawImage(video, (1200 - w) / 2, (900 - h) / 2, w, h);
	return canvas.toDataURL("image/jpeg", 0.95);
}
function stop(stream?: MediaStream) {
	for (const track of stream?.getTracks() ?? []) track.stop();
}
export function Booth({
	finish,
}: {
	finish?: (photos: string[]) => React.ReactNode;
}) {
	const video = useRef<HTMLVideoElement>(null);
	const active = useRef<MediaStream | null>(null);
	const version = useRef(0);
	const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
	const [device, select] = useState("");
	const [status, set] = useState<
		"idle" | "loading" | "ready" | "shooting" | "done"
	>("idle");
	const [error, fail] = useState("");
	const [photos, save] = useState<string[]>([]);
	const [target, aim] = useState<number | null>(null);
	const [count, tick] = useState(0);
	const close = useCallback(() => {
		version.current++;
		if (active.current) stop(active.current);
		active.current = null;
	}, []);
	useEffect(() => {
		function leave() {
			close();
			set((s) => (s === "done" ? s : "idle"));
			tick(0);
		}
		function hidden() {
			if (document.hidden && active.current) leave();
		}
		window.addEventListener("pagehide", leave);
		document.addEventListener("visibilitychange", hidden);
		return () => {
			close();
			window.removeEventListener("pagehide", leave);
			document.removeEventListener("visibilitychange", hidden);
		};
	}, [close]);
	async function open(id = device) {
		close();
		fail("");
		if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
			set("idle");
			fail("Open in a camera-compatible browser over HTTPS or localhost.");
			return;
		}
		set("loading");
		const token = version.current;
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					width: { ideal: 1600 },
					height: { ideal: 1200 },
					...(id ? { deviceId: { exact: id } } : { facingMode: "user" }),
				},
			});
			if (token !== version.current || !video.current || document.hidden) {
				stop(stream);
				if (token === version.current) set("idle");
				return;
			}
			active.current = stream;
			const track = stream.getVideoTracks()[0];
			track.onended = () => {
				if (token === version.current) {
					close();
					set("idle");
					fail("Camera disconnected. Reconnect and try again.");
				}
			};
			select(track.getSettings().deviceId ?? "");
			video.current.srcObject = stream;
			await video.current.play();
			if (token !== version.current) return;
			set("ready");
			const list = await navigator.mediaDevices
				.enumerateDevices()
				.catch(() => []);
			if (token === version.current)
				setDevices(list.filter((d) => d.kind === "videoinput"));
		} catch (e) {
			if (token !== version.current) return;
			close();
			select("");
			set(photos.length === 4 ? "done" : "idle");
			const name = (e as Error).name;
			fail(
				name === "NotAllowedError"
					? "Camera access denied. Allow camera access in site settings and retry."
					: name === "NotFoundError"
						? "No camera found. Connect one and retry."
						: "Camera unavailable. Close other camera apps and try again.",
			);
		}
	}
	async function capture() {
		const token = version.current;
		set("shooting");
		const next = [...photos];
		for (let i = target ?? photos.length; i < 4; i++) {
			for (let n = 3; n > 0; n--) {
				tick(n);
				await new Promise((resolve) => setTimeout(resolve, 1000));
				if (token !== version.current) return;
			}
			tick(0);
			try {
				if (!video.current || active.current?.getVideoTracks()[0]?.muted)
					throw Error();
				next[i] = snap(video.current);
				save([...next]);
			} catch {
				close();
				set(photos.length === 4 ? "done" : "idle");
				fail("Could not take this shot. Reconnect your camera and retry.");
				return;
			}
			if (target !== null || i === 3) break;
			await new Promise((resolve) => setTimeout(resolve, 400));
			if (token !== version.current) return;
		}
		close();
		aim(null);
		set("done");
	}
	function restart() {
		close();
		aim(null);
		save([]);
		set("idle");
		fail("");
		tick(0);
	}
	return (
		<div className="booth">
			{status === "done" &&
				(finish ? finish(photos) : <Strip photos={photos} />)}
			<div hidden={status === "done"}>
				<div className="view">
					<video
						muted
						playsInline
						ref={video}
						aria-label="Mirrored camera preview"
						hidden={status === "idle"}
					/>
					{status === "idle" && <Camera size={54} />}
					{status === "shooting" && (
						<strong role="status">{count || "✓"}</strong>
					)}
				</div>

				{status === "idle" && (
					<button type="button" className="primary" onClick={() => open()}>
						Enable camera
					</button>
				)}
				{status === "loading" && <p>Waiting for camera…</p>}
				{status === "ready" && (
					<>
						{devices.length > 1 && (
							<select
								aria-label="Camera"
								value={device}
								onChange={(e) => open(e.target.value)}
							>
								{devices.map((d, i) => (
									<option key={d.deviceId} value={d.deviceId}>
										{d.label || `Camera ${i + 1}`}
									</option>
								))}
							</select>
						)}
						<button type="button" className="primary" onClick={capture}>
							{target !== null
								? `Retake shot ${target + 1}`
								: photos.length
									? "Resume"
									: "Start countdown"}
						</button>
					</>
				)}
				{(status === "loading" ||
					status === "shooting" ||
					status === "ready") && (
					<button
						type="button"
						onClick={() => {
							close();
							tick(0);
							aim(null);
							set(photos.length === 4 ? "done" : "idle");
						}}
					>
						Cancel
					</button>
				)}
			</div>
			<div>
				<p role="alert">{error}</p>
				<p>
					{status === "done"
						? "Choose a photo to retake."
						: `${photos.length} / 4 photos · 3 seconds per shot`}
				</p>
				<div className="shots">
					{photos.map((src, i) => (
						<button
							type="button"
							key={["one", "two", "three", "four"][i]}
							disabled={status !== "done"}
							onClick={() => {
								aim(i);
								open();
							}}
						>
							<img src={src} alt={`Retake frame ${i + 1}`} />
						</button>
					))}
				</div>
				{photos.length > 0 && (
					<button type="button" onClick={restart}>
						Start over
					</button>
				)}
			</div>
		</div>
	);
}
