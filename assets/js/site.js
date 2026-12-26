/* Shared by every page: phone menu, contact form, and tonight's moon. */
(function() {

	document.documentElement.classList.add('js');

	// Phone menu
	var button = document.querySelector('.menu-btn'),
		nav = document.getElementById('nav');

	function setMenu(open) {
		nav.classList.toggle('is-open', open);
		button.setAttribute('aria-expanded', String(open));
		button.textContent = open ? 'Close' : 'Menu';
	}
	if (button && nav) {
		button.addEventListener('click', function() { setMenu(!nav.classList.contains('is-open')); });
		nav.addEventListener('click', function(e) { if (e.target.tagName === 'A') setMenu(false); });
		document.addEventListener('keydown', function(e) {
			if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); button.focus(); }
		});
	}

	// Home page: the menu bar sits clear on top of the opening photo until you scroll
	var hero = document.querySelector('.hero'),
		bar = document.querySelector('.top');
	if (hero && bar) {
		var check = function() { bar.classList.toggle('is-clear', window.pageYOffset < 60 + hero.offsetTop + bar.offsetHeight); };
		window.addEventListener('scroll', check, { passive: true });
		check();
	}

	// Contact form: sent to Netlify Forms without leaving the page
	var form = document.getElementById('contact-form');
	if (form && window.fetch) form.addEventListener('submit', function(e) {
		e.preventDefault();
		var send = form.querySelector('[type="submit"]'),
			error = form.querySelector('.form-error');
		var data = new FormData(form);
		data.set('form-name', 'contact'); // tells Netlify which form this is
		send.disabled = true;
		error.textContent = '';
		fetch('/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams(data).toString()
		}).then(function(res) {
			if (!res.ok) throw new Error('contact form returned ' + res.status);
			var thanks = document.querySelector('.thank-you');
			form.hidden = true;
			thanks.hidden = false;
			thanks.focus();
		}).catch(function(err) {
			console.warn(err);
			send.disabled = false;
			error.textContent = 'Your message did not send. Please try again.';
		});
	});

	// Tonight's moon, and the day's sign for planting by the signs
	var moon = document.querySelector('.moon');
	if (moon) {
		var SIGNS = [['Aries', 'head'], ['Taurus', 'neck'], ['Gemini', 'arms'], ['Cancer', 'breast'], ['Leo', 'heart'], ['Virgo', 'bowels'],
				['Libra', 'kidneys'], ['Scorpio', 'loins'], ['Sagittarius', 'thighs'], ['Capricorn', 'knees'], ['Aquarius', 'legs'], ['Pisces', 'feet']],
			PHASES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'],
			now = new Date(),
			place = sky(now),
			phase = turn(place.moon - place.sun) / 360,
			quarter = Math.round(phase * 4),
			near = Math.abs(phase * 4 - quarter) < 0.136, // within a day of a named phase
			waning = phase > 0.5,
			p = waning ? 1 - phase : phase,
			rx = (Math.abs(Math.cos(2 * Math.PI * p)) * 20).toFixed(2),
			sign = SIGNS[Math.floor(sky(noonEastern(now)).moon / 30)];

		moon.querySelector('.lit').setAttribute('d', 'M0,-20 A20,20 0 0,1 0,20 A' + rx + ',20 0 0,' + (p < 0.25 ? 0 : 1) + ' 0,-20Z');
		if (waning) moon.querySelector('.lit').setAttribute('transform', 'scale(-1,1)');
		moon.querySelector('.phase').textContent = "Tonight's moon: " + (near ? PHASES[(quarter % 4) * 2] : PHASES[Math.floor(phase * 4) * 2 + 1]);
		moon.querySelector('.sign').textContent = "Today's sign: " + sign[0] + ', the ' + sign[1];
		moon.hidden = false;
	}

	function turn(degrees) { return ((degrees % 360) + 360) % 360; }

	// Where the moon and sun sit along the zodiac, in degrees from the start of Aries.
	// Main terms from Jean Meeus, Astronomical Algorithms: close enough to time a sign change within about ten minutes.
	function sky(date) {
		var T = (date.getTime() / 864e5 + 2440587.5 - 2451545) / 36525,
			D = 297.8501921 + 445267.1114034 * T, // moon's distance from the sun
			M = 357.5291092 + 35999.0502909 * T,  // sun's place in its orbit
			A = 134.9633964 + 477198.8675055 * T, // moon's place in its orbit
			F = 93.272095 + 483202.0175233 * T;   // moon's distance from its node

		function sin(degrees) { return Math.sin(degrees * Math.PI / 180); }

		return {
			sun: turn(280.46646 + 36000.76983 * T + 1.914602 * sin(M) + 0.019993 * sin(2 * M)),
			moon: turn(218.3164477 + 481267.88123421 * T
				+ 6.288774 * sin(A) + 1.274027 * sin(2 * D - A) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * A)
				- 0.185116 * sin(M) - 0.114332 * sin(2 * F) + 0.058793 * sin(2 * D - 2 * A) + 0.057066 * sin(2 * D - M - A)
				+ 0.053322 * sin(2 * D + A) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - A) - 0.03472 * sin(D)
				- 0.030383 * sin(M + A) + 0.015327 * sin(2 * D - 2 * F) - 0.012528 * sin(A + 2 * F) + 0.01098 * sin(A - 2 * F)
				+ 0.010675 * sin(4 * D - A) + 0.010034 * sin(3 * A))
		};
	}

	// The moon can change signs partway through a day, so each day takes the sign it is in at noon in East Tennessee.
	function noonEastern(date) {
		var ymd = date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }),
			guess = new Date(ymd + 'T17:00:00Z'),
			hour = Number(guess.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }));
		return new Date(guess.getTime() - (hour - 12) * 36e5);
	}

})();
