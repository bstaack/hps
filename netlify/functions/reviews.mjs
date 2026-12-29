// Netlify Function: customer reviews, kept in Sanity until Haley approves them.
// Served at /.netlify/functions/reviews and used by assets/js/reviews.js.
//
//   GET                         -> { reviews: [{ name, text }] }, approved ones only, newest first
//   POST { name, email, text }  -> 201, saved as "new" and not shown until she approves it in the Studio
//
// The email is only for Haley and never leaves this function. Uses the same environment variables as booking.mjs.

import { clean, json, sanityClient } from "../lib/api.mjs";

// Stops a flood of junk from filling the Studio. Clears as she approves or hides them.
const MAX_WAITING = 100;

export default async (request) => {
	const sanity = sanityClient();
	try {
		if (request.method === "GET") return json({ reviews: sanity ? await approved(sanity) : [] });
		if (request.method === "POST") return await save(sanity, request);
		return json({ error: "Method not allowed" }, 405);
	} catch (error) {
		console.error("reviews:", error);
		return json({ error: "Something went wrong. Please try again, or send Haley a message." }, 500);
	}
};

function approved(sanity) {
	return sanity.query(`*[_type == "review" && status == "approved" && defined(name) && defined(text)] | order(coalesce(createdAt, _createdAt) desc)[0...50]{name, text}`);
}

async function save(sanity, request) {
	if (!sanity) return json({ error: "Reviews aren't set up yet. Please send Haley a message." }, 503);

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: "Invalid request" }, 400);
	}

	// Honeypot field: real visitors never see or fill it.
	if (!body || body.website) return json({ error: "Invalid request" }, 400);

	const name = clean(body.name, 60);
	const email = clean(body.email, 200);
	const text = clean(body.text, 3000);
	if (!name) return json({ error: "Please enter your name." }, 400);
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Please enter a valid email address." }, 400);
	if (text.length < 20) return json({ error: "Please write a sentence or two for your review." }, 400);

	const waiting = await sanity.query(`count(*[_type == "review" && status == "new"])`);
	if (waiting >= MAX_WAITING) return json({ error: "Reviews are paused right now. Please send Haley a message instead." }, 503);

	await sanity.create({ _type: "review", status: "new", name, email, text, createdAt: new Date().toISOString() });
	return json({ ok: true }, 201);
}
