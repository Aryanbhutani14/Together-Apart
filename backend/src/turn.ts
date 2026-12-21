export async function cloudflareIce(
	key: string,
	token: string,
	request = fetch,
): Promise<RTCIceServer[]> {
	if (!/^[\w-]+$/.test(key) || !token) throw Error("Missing TURN credentials");
	const response = await request(
		`https://rtc.live.cloudflare.com/v1/turn/keys/${key}/credentials/generate-ice-servers`,
		{
			method: "POST",
			redirect: "error",
			signal: AbortSignal.timeout(8000),
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ ttl: 2100 }),
		},
	);
	if (!response.ok) throw Error("TURN credentials unavailable");
	const { iceServers } = await response.json();
	if (!Array.isArray(iceServers)) throw Error("Invalid ICE response");
	const result: RTCIceServer[] = [];
	for (const { urls, username, credential } of iceServers) {
		const list = [urls]
			.flat()
			.filter(
				(u) =>
					typeof u === "string" &&
					/^(stun|turn|turns):[\w.-]+:\d+(\?transport=(udp|tcp))?$/.test(u) &&
					!/:53(\?|$)/.test(u),
			);
		if (!list.length) continue;
		if (list.some((u) => u.startsWith("turn"))) {
			if (
				typeof username !== "string" ||
				!username ||
				typeof credential !== "string" ||
				!credential ||
				credential === token
			)
				throw Error("Invalid relay credentials");
			result.push({ urls: list, username, credential });
		} else result.push({ urls: list });
	}
	if (!result.some((s) => s.credential)) throw Error("No TURN relay returned");
	return result;
}
