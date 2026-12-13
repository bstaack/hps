// Works out which appointment times are free. Pure functions, no network, so they
// can be tested on their own. Used by netlify/functions/booking.mjs.
//
// All of Haley's hours are in her local time zone (TIME_ZONE). Dates are "YYYY-MM-DD"
// strings in that zone, times are "HH:MM", and instants are ISO strings in UTC.

export const TIME_ZONE = "America/New_York";

// Offer a new start time every SLOT_STEP minutes inside each window of open hours.
export const SLOT_STEP = 30;

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MINUTE = 60 * 1000;

// Milliseconds that `timeZone` is ahead of UTC at the instant `ms`.
function zoneOffset(ms, timeZone) {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone, hourCycle: "h23",
			year: "numeric", month: "2-digit", day: "2-digit",
			hour: "2-digit", minute: "2-digit", second: "2-digit"
		}).formatToParts(new Date(ms)).map((p) => [p.type, p.value])
	);
	const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
	return asUtc - Math.floor(ms / 1000) * 1000;
}

// The UTC instant (ms) of a wall-clock time on a date in `timeZone`. Handles DST.
export function zonedTime(date, minutes, timeZone = TIME_ZONE) {
	const [y, m, d] = date.split("-").map(Number);
	const guess = Date.UTC(y, m - 1, d, 0, minutes);
	let result = guess - zoneOffset(guess, timeZone);
	const corrected = guess - zoneOffset(result, timeZone);
	if (corrected !== result) result = corrected;
	return result;
}

// The "YYYY-MM-DD" date in `timeZone` at instant `ms`.
export function zonedDate(ms, timeZone = TIME_ZONE) {
	return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
		.format(new Date(ms));
}

export function addDays(date, days) {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function dayKey(date) {
	const [y, m, d] = date.split("-").map(Number);
	return DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

const toMinutes = (hhmm) => {
	const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

// Open hours on `date` as [[firstStartMinutes, lastStartMinutes], ...]. A day off / extra hours
// entry covering the date replaces the weekly hours for that date.
export function hoursOn(date, settings, overrides = []) {
	const override = overrides.find((o) => o.date && o.date <= date && date <= (o.endDate || o.date));
	const ranges = override
		? (override.closed === false ? override.hours || [] : [])
		: (settings.weeklyHours || []).filter((h) => h.day === dayKey(date));
	return ranges
		.map((h) => [toMinutes(h.start), toMinutes(h.end)])
		.filter(([start, end]) => start !== null && end !== null && end > start)
		.sort((a, b) => a[0] - b[0]);
}

// The first and last dates people may book, given the settings and the time now.
export function bookingWindow(settings, now) {
	const first = zonedDate(now + (settings.minNoticeHours || 0) * 60 * MINUTE);
	const last = addDays(zonedDate(now), settings.maxDaysAhead || 60);
	return { first, last };
}

/**
 * Free start times for a session, by date.
 * @param settings   bookingSettings document
 * @param duration   session length in minutes
 * @param overrides  availabilityOverride documents
 * @param bookings   active bookings [{start, end}] (ISO strings), cancelled ones left out
 * @param from, to   "YYYY-MM-DD" range to look at (inclusive)
 * @param now        current time in ms
 * @returns {"YYYY-MM-DD": ["2026-12-20T15:00:00.000Z", ...]} (dates with no free time are left out)
 */
export function freeSlots({ settings, duration, overrides = [], bookings = [], from, to, now }) {
	const result = {};
	if (!settings || !(duration > 0)) return result;

	const buffer = (settings.bufferMinutes || 0) * MINUTE;
	const earliest = now + (settings.minNoticeHours || 0) * 60 * MINUTE;
	const window = bookingWindow(settings, now);
	const first = from > window.first ? from : window.first;
	const last = to < window.last ? to : window.last;

	const taken = bookings
		.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }))
		.filter((b) => !Number.isNaN(b.start) && !Number.isNaN(b.end));

	for (let date = first; date <= last; date = addDays(date, 1)) {
		if (settings.maxPerDay) {
			const sameDay = taken.filter((b) => zonedDate(b.start) === date).length;
			if (sameDay >= settings.maxPerDay) continue;
		}

		const times = [];
		for (const [open, close] of hoursOn(date, settings, overrides)) {
			// `close` is the last time an appointment may start, so a session can run past it.
			for (let minute = open; minute <= close; minute += SLOT_STEP) {
				const start = zonedTime(date, minute);
				const end = start + duration * MINUTE;
				if (start < earliest) continue;
				const clashes = taken.some((b) => start < b.end + buffer && end + buffer > b.start);
				if (!clashes) times.push(new Date(start).toISOString());
			}
		}
		if (times.length) result[date] = [...new Set(times)];
	}
	return result;
}

// True when two bookings are closer together than the break between appointments.
export function overlaps(a, b, bufferMinutes = 0) {
	const buffer = bufferMinutes * MINUTE;
	return Date.parse(a.start) < Date.parse(b.end) + buffer && Date.parse(a.end) + buffer > Date.parse(b.start);
}
