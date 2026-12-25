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

	// Tonight's moon, worked out from a known new moon and the average lunar month
	var moon = document.querySelector('.moon');
	if (moon) {
		var month = 29.530588853,
			age = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % month,
			phase = age / month,
			names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'],
			quarter = Math.round(phase * 4),
			near = Math.abs(phase * 4 - quarter) < 0.136, // within a day of a named phase
			name = near ? names[(quarter % 4) * 2] : names[Math.floor(phase * 4) * 2 + 1],
			waning = phase > 0.5,
			p = waning ? 1 - phase : phase,
			rx = (Math.abs(Math.cos(2 * Math.PI * p)) * 20).toFixed(2);

		moon.querySelector('.lit').setAttribute('d', 'M0,-20 A20,20 0 0,1 0,20 A' + rx + ',20 0 0,' + (p < 0.25 ? 0 : 1) + ' 0,-20Z');
		if (waning) moon.querySelector('.lit').setAttribute('transform', 'scale(-1,1)');
		moon.querySelector('span').textContent = "Tonight's moon: " + name;
		moon.hidden = false;
	}

})();
