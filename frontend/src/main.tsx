import { Live } from "./Live";
import { Duo } from "./Duo";
import { createRoot } from "react-dom/client";
import { useRef, useState } from "react";
import {
	Camera,
	Heart,
	Users,
	LockKeyhole,
	ArrowLeft,
	X,
	UserRound,
} from "lucide-react";
import "@fontsource-variable/cormorant-garamond/index.css";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/caveat/index.css";
import "./style.css";

function Prints() {
	return (
		<div className="prints" aria-hidden="true">
			{["just me", "us, always"].map((label, i) => (
				<div key={label} className="print">
					{[0, 1, 2, 3].map((n) => (
						<div
							key={n}
							style={{
								backgroundPosition: `${i * 100}% ${(n * 100) / 3}%`,
							}}
						/>
					))}
					{label} {i === 1 && <Heart size={17} />}
				</div>
			))}
			<svg viewBox="0 0 90 90" className="spark">
				<title>Stars</title>
				<path d="M33 5Q32 37 9 40Q32 42 32 73Q35 43 56 40Q35 37 33 5ZM67 40Q66 57 54 59Q66 60 67 79Q68 61 81 59Q69 57 67 40Z" />
			</svg>
		</div>
	);
}
function App() {
	const [mode, setMode] = useState(
		location.hash.startsWith("#live/")
			? "Live"
			: location.hash.startsWith("#duo/")
				? "Duo"
				: "",
	);
	function home() {
		history.replaceState(null, "", location.pathname);
		setMode("");
	}
	const info = useRef<HTMLDialogElement>(null);
	return (
		<>
			<header>
				<button type="button" className="brand" onClick={home}>
					<Camera />
					Together Apart
				</button>
				<button
					type="button"
					className="help"
					onClick={() => info.current?.showModal()}
				>
					How it works
				</button>
			</header>
			<main>
				{!mode ? (
					<section className="hero">
						<div>
							<div className="kicker">
								<span /> Online photobooth
							</div>
							<h1>
								Different places.
								<br />
								<em>Same frame.</em>
							</h1>
							<p>
								Take four photos, solo or with someone far away. Turn them into
								a keepsake photo strip.
							</p>
							<div className="actions">
								<button
									type="button"
									className="primary"
									onClick={() => setMode("Solo")}
								>
									<UserRound />
									Solo Booth
								</button>
								<button type="button" onClick={() => setMode("Duo")}>
									<Users />
									Duo Booth
								</button>
							</div>
							<small>
								<LockKeyhole size={15} />
								Solo photos stay on your device.
							</small>
						</div>
						<Prints />
					</section>
				) : (
					<section className="studio">
						<button type="button" onClick={home}>
							<ArrowLeft />
							Back home
						</button>
						<h2>{mode} Booth</h2>
						{mode === "Live" ? (
							<Live />
						) : mode === "Solo" ? (
							<Booth />
						) : (
							<Duo onLive={() => setMode("Live")} />
						)}
					</section>
				)}
			</main>
			<dialog ref={info} aria-label="How it works">
				<button
					type="button"
					aria-label="Close"
					className="float-right"
					onClick={() => info.current?.close()}
				>
					<X />
				</button>
				<h2>How it works</h2>
				<p>
					Choose a booth and enable your camera. You’ll have three seconds to
					pose before each of four shots.
				</p>
				<p>Review your photos, retake any shot and save your strip as a PNG.</p>
			</dialog>
		</>
	);
}
createRoot(document.getElementById("root") as HTMLElement).render(<App />);
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import { Booth } from "./Booth";
