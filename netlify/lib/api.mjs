// Shared by the functions that talk to Sanity: booking.mjs and reviews.mjs.

const API_VERSION = "v2025-02-19";

// Null until the Netlify environment variables are set.
export function sanityClient() {
	const { SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset = "production", SANITY_API_TOKEN: token } = process.env;
	if (!projectId || !token) return null;
	const base = `https://${projectId}.api.sanity.io/${API_VERSION}/data`;
	const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

	async function call(url, payload) {
		const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(`Sanity ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
		return data;
	}

	return {
		async query(query, params = {}) {
			const data = await call(`${base}/query/${dataset}?perspective=published`, { query, params });
			return data.result;
		},
		async mutate(mutations) {
			return call(`${base}/mutate/${dataset}?returnIds=true&visibility=sync`, { mutations });
		},
		async create(doc) {
			const data = await this.mutate([{ create: doc }]);
			return data.results?.[0]?.id;
		}
	};
}

export const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function json(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
	});
}
