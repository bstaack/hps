// The deposit for a session, paid to Haley by Venmo before she confirms the booking.
// It is on only when both the Venmo username and the percentage are filled in under
// Booking Settings in the Studio. Otherwise bookings are confirmed right away.

export const venmoName = (settings) => (settings?.venmoUsername || "").trim().replace(/^@/, "");

// Dollars, such as 17.5, or null when no deposit is due.
export function depositFor(session, settings) {
	const percent = Math.min(Number(settings?.depositPercent) || 0, 100);
	const price = /^\$(\d+(?:\.\d{1,2})?)$/.exec((session?.price || "").trim());
	if (!venmoName(settings) || percent <= 0 || !price) return null;
	return Math.round(Number(price[1]) * percent) / 100 || null;
}
