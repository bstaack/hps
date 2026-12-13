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

## One-time setup

1. **Create the Sanity project.** At https://www.sanity.io/manage create a project (for example
   "Haley Staack") with a dataset named `production`. Set the dataset's visibility to **Private**
   (Project → Datasets), because bookings contain people's names, emails and phone numbers.
2. **Point the Studio at it.** Put the project ID in `sanity.config.js` and `sanity.cli.js`
   (replace `REPLACE_WITH_PROJECT_ID`), commit and push.
3. **Load the starter data and deploy the Studio** (needs Node 22.21 or newer):

   ```bash
   cd studio
   npm install
   npx sanity login
   npx sanity dataset import seed.ndjson production
   npx sanity deploy
   ```

   The Studio is then at https://haleystaack.sanity.studio. The import adds her current session
   types and prices plus empty weekly hours (no times are bookable until she fills those in).
4. **Invite Haley** at sanity.io/manage → Members, so she can log in to the Studio.
5. **Create a token for the website.** sanity.io/manage → API → Tokens → Add API token, with
   **Editor** permissions. Copy it.
6. **Add the Netlify environment variables** (Netlify → haleystaack.com project → Project
   configuration → Environment variables), each available to **Functions**:
   - `SANITY_PROJECT_ID`: the project ID
   - `SANITY_DATASET`: `production`
   - `SANITY_API_TOKEN`: the token from step 5

   Then trigger a new deploy so the function picks them up.
7. **Turn on booking emails.** After that deploy, Netlify → Forms should list a form named
   `booking`. Under Project configuration → Notifications → Form submission notifications,
   add an email notification for the `booking` form to Haley's email address.

Until step 6 is done the website shows a "send me a message to book" note instead of the booking
calendar, so it is safe to deploy the site before Sanity is ready.
