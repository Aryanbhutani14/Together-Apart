import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

function tint(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	filter: string,
) {
	if (filter === "Original") return;
	const image = ctx.getImageData(x, y, 1200, 900);
	const d = image.data;
	for (let i = 0; i < d.length; i += 4) {
		const r = d[i],
			g = d[i + 1],
			b = d[i + 2];
		if (filter === "Monochrome") {
			d[i] = d[i + 1] = d[i + 2] = 0.299 * r + 0.587 * g + 0.114 * b;
		} else if (filter === "Sepia") {
			d[i] = 0.393 * r + 0.769 * g + 0.189 * b;
			d[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b;
			d[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b;
		} else {
			d[i] = 0.92 * r + 30;
			d[i + 1] = 0.85 * g + 20;
			d[i + 2] = 0.75 * b + 22;
		}
	}
	ctx.putImageData(image, x, y);
}
export function Strip({
	photos,
	duo = false,
}: {
	photos: string[];
	duo?: boolean;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [filter, choose] = useState("Original");
	const [frame, color] = useState("#fffdf8");
	const [caption, write] = useState("");
	const [dated, date] = useState(false);
	const [url, set] = useState("");
	const [error, fail] = useState(false);
	useEffect(() => {
		let cancelled = false,
			link = "";
		set("");
		fail(false);
		async function draw() {
			const images = await Promise.all(
				photos.map(async (src) => {
					const img = new Image();
					img.src = src;
					await img.decode();
					return img;
				}),
			);
			if (!duo)
				await document.fonts.load('80px "Caveat Variable"').catch(() => []);
			const c = canvas.current;
			const ctx = c?.getContext("2d", { willReadFrequently: true });
			if (!ctx || !c || cancelled) return;
			ctx.fillStyle = frame;
			ctx.fillRect(0, 0, c.width, c.height);
			images.forEach((img, i) => {
				const x = 60 + (duo ? i % 2 : 0) * 1240,
					y = 60 + Math.floor(i / (duo ? 2 : 1)) * 940;
				ctx.drawImage(img, x, y, 1200, 900);
				tint(ctx, x, y, filter);
			});
			ctx.fillStyle = frame === "#382c26" ? "#fffdf8" : "#382c26";
			ctx.textAlign = "center";
			ctx.font = '80px "Caveat Variable", cursive';
			ctx.fillText(caption, c.width / 2, dated ? 3880 : 3910, 1200);
			if (dated) {
				ctx.font = "40px sans-serif";
				ctx.fillText(
					new Date().toLocaleDateString(undefined, { dateStyle: "medium" }),
					c.width / 2,
					3940,
				);
			}
			c.toBlob((blob) => {
				if (cancelled) return;
				if (!blob) {
					fail(true);
					return;
				}
				link = URL.createObjectURL(blob);
				set(link);
			}, "image/png");
		}
		draw().catch(() => {
			if (!cancelled) fail(true);
		});
		return () => {
			cancelled = true;
			if (link) URL.revokeObjectURL(link);
		};
	}, [photos, filter, frame, caption, dated, duo]);
	return (
		<div className="editor">
			<canvas
				ref={canvas}
				width={duo ? 2560 : 1320}
				height={caption || dated ? 4000 : 3840}
				aria-label="Photo strip preview"
			/>
			<div>
				{duo && (
					<>
						<div className="keepsake">Together Apart ♡</div>
						<h3>Your strip is ready</h3>
						<p>
							Four moments, side by side. Save the full-size PNG before you
							leave.
						</p>
					</>
				)}
				{!duo && (
					<>
						<label>
							Filter
							<select value={filter} onChange={(e) => choose(e.target.value)}>
								{["Original", "Monochrome", "Sepia", "Vintage"].map((name) => (
									<option key={name}>{name}</option>
								))}
							</select>
						</label>
						<label>
							Frame color
							<select value={frame} onChange={(e) => color(e.target.value)}>
								<option value="#fffdf8">Ivory</option>
								<option value="#efe5d5">Beige</option>
								<option value="#d5a6a0">Dusty rose</option>
								<option value="#382c26">Espresso</option>
							</select>
						</label>
						<label>
							Caption
							<input
								type="text"
								placeholder="A little memory…"
								maxLength={42}
								value={caption}
								onChange={(e) => write(e.target.value)}
							/>
						</label>
						<label>
							<input
								type="checkbox"
								checked={dated}
								onChange={(e) => date(e.target.checked)}
							/>{" "}
							Add today’s date
						</label>
					</>
				)}
				{error ? (
					<p role="alert">Couldn’t render your strip. Try again.</p>
				) : url ? (
					<a
						className="primary flex gap-2 justify-center mt-5"
						href={url}
						download="together-apart.png"
					>
						<Download />
						Download PNG
					</a>
				) : (
					<p>Preparing strip…</p>
				)}
			</div>
		</div>
	);
}
