/*
	Customer reviews, through the Netlify function in netlify/functions/reviews.mjs.
	- On readings.html, adds the reviews Haley has approved after the ones written into the page.
	- On review.html, sends a new review. It waits in the Studio until she approves it. Haley also gets
	  an email, through the same Netlify "booking" form as online bookings (defined in book.html).
*/
(function() {

	var API = '/.netlify/functions/reviews',
		list = document.querySelector('[data-reviews]'),
		form = document.getElementById('review-form');

	if (list) fetch(API)
		.then(function(res) { return res.json(); })
		.then(function(data) {
			(data.reviews || []).forEach(function(review) {
				var quote = document.createElement('blockquote'),
					parts = review.text.trim().replace(/^["\u201c]|["\u201d]$/g, '').split(/\s*\n\s*/),
					footer = document.createElement('footer'),
					name = document.createElement('b');
				parts.forEach(function(part, i) {
					var p = document.createElement('p');
					p.textContent = (i ? '' : '\u201c') + part + (i === parts.length - 1 ? '\u201d' : '');
					quote.appendChild(p);
				});
				name.textContent = review.name;
				footer.appendChild(name);
				quote.appendChild(footer);
				list.appendChild(quote);
			});
		})
		.catch(function(err) { console.warn('reviews:', err); });

	if (form) form.addEventListener('submit', function(e) {
		e.preventDefault();
		var data = { name: value('name'), email: value('email'), text: value('text'), website: value('website') },
			send = form.querySelector('[type="submit"]'),
			error = form.querySelector('.form-error');

		error.textContent = '';
		if (!data.name) return problem('Please enter your name.', 'name');
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return problem('Please enter a valid email address.', 'email');
		if (data.text.length < 20) return problem('Please write a sentence or two for your review.', 'text');

		send.disabled = true;
		fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
			.then(function(res) { return res.json().then(function(body) { return { status: res.status, body: body }; }); })
			.then(function(res) {
				if (res.status !== 201) { send.disabled = false; return problem(res.body.error || 'Your review did not send. Please try again.'); }
				tellHaley(data);
				var done = document.querySelector('.offer-done');
				form.hidden = true;
				done.hidden = false;
				done.focus();
			})
			.catch(function(err) {
				console.warn('reviews:', err);
				send.disabled = false;
				problem('Your review did not send. Please try again, or send me a message below.');
			});

		function value(name) { return form.querySelector('[name="' + name + '"]').value.trim(); }
		function problem(text, field) {
			error.textContent = text;
			if (field) form.querySelector('[name="' + field + '"]').focus();
		}
	});

	function tellHaley(data) {
		fetch('/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				'form-name': 'booking',
				name: data.name,
				email: data.email,
				session: 'NEW REVIEW, waiting for your approval',
				when: 'Approve it at https://www.haleystaack.com/studio under "Reviews to approve"',
				message: data.text
			}).toString()
		}).catch(function(err) { console.warn('review email:', err); });
	}

})();
