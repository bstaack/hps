// Netlify Function: online booking for readings, backed by Sanity.
// Served at /.netlify/functions/booking and used by assets/js/booking.js.
//
//   GET                                   -> { open, timeZone, sessionTypes, firstDate, lastDate }
//   GET ?session=<id>&from=YYYY-MM-DD&to=YYYY-MM-DD -> { days: { "YYYY-MM-DD": [isoStart, ...] } }
//   POST { session, start, format, name, email, phone, message } -> 201 { booking }
//
// When a Venmo deposit is due (netlify/lib/deposit.mjs), a new booking holds its time with the status
// "pending" until Haley sees the payment and changes it to "booked" in the Studio.
//
// Haley edits her hours, days off and session types in Sanity Studio (sanity/ folder).
// Needs these Netlify environment variables:
//   SANITY_PROJECT_ID, SANITY_DATASET (e.g. "production"),
//   SANITY_API_TOKEN (an Editor token from sanity.io/manage, never exposed to visitors).
// Until they are set, GET answers { open: false } and the page shows the contact form instead.
// The dataset should be private, since bookings hold people's names and contact details.

import { TIME_ZONE, addDays, bookingWindow, freeSlots, overlaps, zonedDate } from "../lib/booking-slots.mjs";
import { depositFor, venmoName } from "../lib/deposit.mjs";

const API_VERSION = "v2025-02-19";
const FORMATS = ["in-person", "video", "phone"];
const MAX_RANGE_DAYS = 62;

export default async (request) => {
	const sanity = sanityClient();
	try {
		if (request.method === "GET") return await handleGet(sanity, new URL(request.url).searchParams);
		if (request.method === "POST") return await handlePost(sanity, request);
		return json({ error: "Method not allowed" }, 405);
	} catch (error) {
		console.error("booking:", error);
		return json({ error: "Something went wrong. Please try again, or send Haley a message." }, 500);
	}
};

async function handleGet(sanity, params) {
	const { settings, sessionTypes } = sanity ? await loadSetup(sanity) : {};
	if (!settings || settings.bookingsOpen === false || !sessionTypes?.length) return json({ open: false });

	const sessionId = params.get("session");
	if (!sessionId) {
		const window = bookingWindow(settings, Date.now());
		return json({
			open: true,
			timeZone: TIME_ZONE,
			firstDate: window.first,
			lastDate: window.last,
			sessionTypes: sessionTypes.map(({ _id, title, durationMinutes, price, description, formats }) => ({
				id: _id, title, durationMinutes, price, description, deposit: depositFor({ price }, settings), formats: formats?.length ? formats : FORMATS
			}))
		});
	}

	const session = sessionTypes.find((s) => s._id === sessionId);
	if (!session) return json({ error: "Unknown session type" }, 404);

	const from = validDate(params.get("from")) || zonedDate(Date.now());
	let to = validDate(params.get("to")) || addDays(from, 31);
	if (to > addDays(from, MAX_RANGE_DAYS)) to = addDays(from, MAX_RANGE_DAYS);

	const days = await slotsFor(sanity, settings, session, from, to);
	return json({ days });
}

async function handlePost(sanity, request) {
	if (!sanity) return json({ error: "Online booking isn't set up yet. Please send Haley a message." }, 503);

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: "Invalid request" }, 400);
	}

	// Honeypot field: real visitors never see or fill it.
	if (body.website) return json({ error: "Invalid request" }, 400);

	const name = clean(body.name, 100);
	const email = clean(body.email, 200);
	const phone = clean(body.phone, 40);
	const message = clean(body.message, 2000);
	const format = FORMATS.includes(body.format) ? body.format : null;
	const start = typeof body.start === "string" && !Number.isNaN(Date.parse(body.start))
		? new Date(body.start).toISOString() : null;

	if (!name) return json({ error: "Please enter your name." }, 400);
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Please enter a valid email address." }, 400);
	if (!format) return json({ error: "Please choose how you would like your reading." }, 400);
	if (!/\d{7,}/.test(phone.replace(/\D/g, ""))) return json({ error: "Please enter your phone number." }, 400);
	// Haley reads this to judge whether a booking is genuine.
	if (message.length < 10) return json({ error: "Please write a sentence or two about yourself and why you would like a reading." }, 400);
	if (!start) return json({ error: "Please choose a time." }, 400);

	const { settings, sessionTypes } = await loadSetup(sanity);
	if (!settings || settings.bookingsOpen === false) return json({ error: "Online booking is closed right now." }, 409);

	const session = sessionTypes.find((s) => s._id === body.session);
	if (!session) return json({ error: "Please choose a session." }, 400);
	if (session.formats?.length && !session.formats.includes(format))
		return json({ error: "That session isn't offered in that format." }, 400);

	// The time must still be free right now.
	const date = zonedDate(Date.parse(start));
	const days = await slotsFor(sanity, settings, session, date, date);
	if (!(days[date] || []).includes(start)) return json({ error: "taken", message: "Sorry, that time was just taken. Please pick another." }, 409);

	const end = new Date(Date.parse(start) + session.durationMinutes * 60 * 1000).toISOString();
	const deposit = depositFor(session, settings);
	const booking = {
		_type: "booking",
		status: deposit ? "pending" : "booked",
		...(deposit && { deposit }),
		name, email, phone, message, format,
		sessionTitle: session.title,
		sessionType: { _type: "reference", _ref: session._id },
		start, end,
		createdAt: new Date().toISOString()
	};
	const id = await sanity.create(booking);

	// Two people could book at once. The earliest-created booking keeps the time, and the day's last
	// place; any later one removes itself and the visitor is asked to pick another time.
	const nearby = await sanity.query(
		`*[_type == "booking" && status != "cancelled" && dateTime(start) < dateTime($before) && dateTime(end) > dateTime($after)] | order(_createdAt asc, _id asc){_id, start, end}`,
		{ before: `${addDays(date, 2)}T00:00:00Z`, after: `${addDays(date, -1)}T00:00:00Z` }
	);
	const winner = nearby.find((b) => overlaps(b, { start, end }, settings.bufferMinutes || 0));
	const timeTaken = winner && winner._id !== id;
	const dayFull = settings.maxPerDay
		&& nearby.filter((b) => zonedDate(Date.parse(b.start)) === date).findIndex((b) => b._id === id) >= settings.maxPerDay;
	if (timeTaken || dayFull) {
		await sanity.mutate([{ delete: { id } }]);
		return json({ error: "taken", message: `Sorry, that ${timeTaken ? "time was just taken" : "day just filled up"}. Please pick another.` }, 409);
	}

	return json({
		booking: { id, start, end, sessionTitle: session.title, format, timeZone: TIME_ZONE, ...(deposit && { deposit, venmo: venmoName(settings) }) }
	}, 201);
}

async function loadSetup(sanity) {
	return sanity.query(`{
		"settings": *[_id == "bookingSettings"][0],
		"sessionTypes": *[_type == "sessionType" && active != false && durationMinutes > 0] | order(order asc, title asc)
	}`);
}

async function slotsFor(sanity, settings, session, from, to) {
	const { overrides, bookings } = await sanity.query(`{
		"overrides": *[_type == "availabilityOverride" && date <= $to && coalesce(endDate, date) >= $from] | order(_updatedAt desc){date, endDate, closed, hours},
		"bookings": *[_type == "booking" && status != "cancelled" && dateTime(start) < dateTime($before) && dateTime(end) > dateTime($after)]{start, end}
	}`, {
		from, to,
		// A day either side so time zone edges and buffers are covered.
		after: new Date(Date.parse(addDays(from, -1))).toISOString(),
		before: new Date(Date.parse(addDays(to, 2))).toISOString()
	});
	return freeSlots({ settings, duration: session.durationMinutes, overrides, bookings, from, to, now: Date.now() });
}

function sanityClient() {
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

const validDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || "") ? value : null);
const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function json(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
	});
}
