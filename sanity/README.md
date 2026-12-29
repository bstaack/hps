# Haley's booking Studio

This is the Sanity Studio where Haley manages online bookings for readings:

- **Upcoming / Past / Cancelled bookings**: everything booked through the website.
  To cancel one, open it and set **Status** to *Cancelled*, then **Publish**. That frees the time slot.
- **Weekly hours & booking settings**: the days and hours she is usually available, the
  break between appointments, how much notice people must give, and how far ahead they can book.
  The switch at the top pauses online booking completely.
- **Days off & extra hours**: block a day or a vacation, or set different hours for specific dates.
- **Session types & prices**: what people can book, how long each takes, and the price shown.

Changes only reach the website after pressing **Publish**. All times are Eastern Time.

The website side lives in `netlify/functions/booking.mjs` (finds open times and saves bookings),
`netlify/lib/booking-slots.mjs` (the time-slot math), and `assets/js/booking.js` (the widget on
readings.html). When someone books, the website also submits the hidden Netlify form named
`booking`, which is what emails Haley.

## Deposits by Venmo

On when **Booking Settings** has both a Venmo username and a deposit percentage. Clear the username to turn it off.

1. Someone books. The booking holds the time as **Waiting for deposit**, and the page shows them a Venmo link
   with the amount and a note filled in. They can change both in Venmo, so check what arrives.
2. When the money arrives, open the booking, set **Status** to *Confirmed*, press **Publish**, and tell the person.
3. If it never arrives, set **Status** to *Cancelled* and **Publish** to free the time. Nothing is released automatically.

The deposit is non-refundable, and moves to a new date with at least 24 hours' notice. That wording is in
`assets/js/booking.js`. The amount is worked out in `netlify/lib/deposit.mjs`. The site can't see Venmo payments.

## Reviews

People leave a review at haleystaack.com/review.html. It waits under **Reviews to approve**, and Haley gets an email
through the same Netlify form as bookings. To show one on the Readings page, set **Status** to *Approved* and press
**Publish**. *Not used* keeps it off. She can add one herself under **All reviews**. Emails are never shown.
Larry's and Mia's reviews are written into readings.html, so they are not in the Studio.

## Setup

Sanity project: **Haley Staack** (`wmz0l5l0`), dataset `production` (private).
Studio: **https://www.haleystaack.com/studio** (also published at https://haleystaack.sanity.studio)

Already done:
- Dataset `production` created and set to private (bookings contain contact details).
- Starter data loaded from `seed.ndjson`: her session types and prices, and booking settings
  with empty weekly hours (no times are bookable until she fills those in).
- Studio built into the website on every Netlify deploy (`netlify/build-studio.sh`, `netlify.toml`)
  and served at haleystaack.com/studio. Sanity CORS allows haleystaack.com and www.haleystaack.com.
- Netlify variables `SANITY_PROJECT_ID` = `wmz0l5l0` and `SANITY_DATASET` = `production`.

Still to do:
1. **Invite Haley** at sanity.io/manage → Haley Staack → Members, so she can log in to the Studio.
2. **Website token.** sanity.io/manage → API → Tokens → Add API token, permissions **Editor**.
   Add it in Netlify (haleystaack.com project → Project configuration → Environment variables)
   as `SANITY_API_TOKEN`, marked as secret. Until it exists the Readings page shows a
   "send me a message to book" note instead of the calendar, so the site is safe either way.
3. **Deploy** the site (merge to master), so Netlify picks up the function, the token and the
   hidden `booking` form.
4. **Booking emails.** Netlify → Project configuration → Notifications → Form submission
   notifications → add an email notification for the `booking` form, to Haley's address.

Schema or Studio changes go live with the next site deploy, since Netlify rebuilds the Studio
each time. To run it locally (needs Node 22.21+), allowed by Sanity CORS at localhost:3333:

```bash
cd sanity
npm install
npx sanity dev
```
