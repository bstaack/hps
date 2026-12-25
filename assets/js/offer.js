/*
	Year of the Goat tarot pull (year-of-the-goat.html). The reading is sent by email, so there is
	no time to choose. Orders go through the same Netlify "booking" form as online bookings
	(defined in book.html), so they reach Haley's email the same way. They don't appear in the Studio.
*/
(function() {

	var form = document.getElementById('offer-form');
	if (!form) return;

	form.addEventListener('submit', function(e) {
		e.preventDefault();
		var name = form.querySelector('[name="name"]').value.trim(),
			email = form.querySelector('[name="email"]').value.trim(),
			send = form.querySelector('[type="submit"]'),
			error = form.querySelector('.form-error');

		error.textContent = '';
		if (!name) return problem('Please enter your name.', 'name');
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return problem('Please enter a valid email address.', 'email');

		send.disabled = true;
		fetch('/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				'form-name': 'booking',
				'bot-field': form.querySelector('[name="bot-field"]').value,
				name: name,
				email: email,
				phone: '',
				session: '2027 Year of the Goat Tarot Pull, 12 cards, $30',
				when: 'No appointment, send by email',
				format: 'Email',
				message: form.querySelector('[name="message"]').value
			}).toString()
		}).then(function(res) {
			if (!res.ok) throw new Error('booking form returned ' + res.status);
			if (window.gtag) gtag('event', 'conversion', { send_to: 'AW-10870091583/KL2DCJLiiLYDEL_eob8o' });
			var done = document.querySelector('.offer-done');
			done.querySelector('.offer-who').textContent = name;
			done.querySelector('.offer-email').textContent = email;
			form.hidden = true;
			done.hidden = false;
			done.focus();
		}).catch(function(err) {
			console.warn(err);
			send.disabled = false;
			problem('Your booking did not send. Please try again, or send me a message below.');
		});

		function problem(text, field) {
			error.textContent = text;
			if (field) form.querySelector('[name="' + field + '"]').focus();
		}
	});

})();
