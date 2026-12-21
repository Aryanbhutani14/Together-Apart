import { useState } from "react";
export const api = import.meta.env.VITE_API_URL || "/api";

export function Copy({ label, url }: { label: string; url: string }) {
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
