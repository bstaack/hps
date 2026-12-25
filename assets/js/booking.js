/*
	Online booking for readings. Fills the [data-booking] element on book.html using
	the Netlify function in netlify/functions/booking.mjs, which reads Haley's hours from Sanity.

	Steps: choose a session -> a day -> a time -> your details -> booked.
	A link such as book.html?session=session-25 opens with that session already chosen.
	If booking is closed or not set up, the element's fallback text (send a message) shows.
	After a booking, the details are also sent through the hidden Netlify "booking" form,
	so Haley gets an email the same way she does for the contact form.
*/
(function() {

	var root = document.querySelector('[data-booking]');
	if (!root || !window.fetch) return;

	var API = '/.netlify/functions/booking';
	var FORMAT_LABELS = { 'in-person': 'In person', video: 'Video call', phone: 'Phone call' };
	var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	var setup = null,
		session = null,
		month = null,      // "YYYY-MM"
		days = {},         // "YYYY-MM-DD" -> [iso starts] for the shown month
		date = null,
		start = null,
		loadToken = 0,
		notice = '',       // shown above the calendar, e.g. when a time was just taken
		draft = {};        // what the visitor has typed, kept when the steps are redrawn

	var app = el('div', { className: 'booking-app' });

	root.classList.add('is-loading');
	fetch(API)
		.then(function(res) { return res.json(); })
		.then(function(data) {
			root.classList.remove('is-loading');
			if (!data || !data.open || !data.sessionTypes || !data.sessionTypes.length) return;
			setup = data;
			root.classList.add('is-open');
			root.appendChild(app);
			var wanted = new URLSearchParams(location.search).get('session');
			setup.sessionTypes.forEach(function(s) { if (s.id === wanted) chooseSession(s); });
			if (!session) render();
		})
		.catch(function(error) {
			root.classList.remove('is-loading');
			console.warn('booking:', error);
		});

	function chooseSession(s) {
		if (session !== s) {
			session = s; date = null; start = null; days = {}; notice = '';
			month = month || setup.firstDate.slice(0, 7);
			loadMonth();
		}
		scrollTo('.booking-step-2');
	}

	// ---------- rendering

	function render() {
		var focused = document.activeElement && app.contains(document.activeElement) && document.activeElement.getAttribute('data-key');
		clear(app);
		app.appendChild(step(1, 'Choose a session', sessionPicker()));
		if (notice) app.appendChild(el('p', { className: 'booking-error', role: 'alert' }, notice));
		if (session) app.appendChild(step(2, 'Choose a day', calendar()));
		if (session && date) app.appendChild(step(3, 'Choose a time', timePicker()));
		if (session && date && start) app.appendChild(step(4, 'Your details', detailsForm()));

		// Redrawing replaces the button just pressed, so put keyboard focus back on it.
		if (focused) {
			var again = app.querySelector('[data-key="' + focused + '"]');
			if (again) again.focus({ preventScroll: true });
		}
	}

	function step(number, title, body) {
		return el('div', { className: 'booking-step booking-step-' + number }, [
			el('h2', { className: 'booking-step-title' }, [el('span', { className: 'booking-step-number' }, String(number)), title]),
			body
		]);
	}

	function sessionPicker() {
		return el('div', { className: 'booking-sessions' }, setup.sessionTypes.map(function(s) {
			return el('button', {
				type: 'button',
				className: 'booking-session' + (session === s ? ' is-selected' : ''),
				'aria-pressed': String(session === s),
				'data-key': 'session-' + s.id,
				onclick: function() { chooseSession(s); }
			}, [
				el('span', { className: 'booking-session-title' }, s.title),
				el('span', { className: 'booking-session-meta' }, [s.durationMinutes + ' min', s.price].filter(Boolean).join(' · ')),
				s.description ? el('span', { className: 'booking-session-desc' }, s.description) : null
			]);
		}));
	}

	function calendar() {
		var first = setup.firstDate.slice(0, 7),
			last = setup.lastDate.slice(0, 7),
			parts = month.split('-').map(Number),
			startDay = new Date(Date.UTC(parts[0], parts[1] - 1, 1)).getUTCDay(),
			count = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate(),
			grid = el('div', { className: 'booking-grid', role: 'grid' }),
			loading = days === null;

		WEEKDAYS.forEach(function(d) { grid.appendChild(el('span', { className: 'booking-weekday' }, d)); });
		for (var i = 0; i < startDay; i++) grid.appendChild(el('span'));
		for (var d = 1; d <= count; d++) {
			var key = month + '-' + pad(d),
				open = !loading && days[key] && days[key].length;
			grid.appendChild(el('button', {
				type: 'button',
				className: 'booking-day' + (open ? ' is-open' : '') + (key === date ? ' is-selected' : ''),
				disabled: !open,
				'data-key': 'day-' + key,
				'aria-label': longDate(key) + (open ? '' : ', no times available'),
				onclick: (function(key) { return function() { date = key; start = null; notice = ''; render(); scrollTo('.booking-step-3', 'nearest'); }; })(key)
			}, String(d)));
		}

		var hasAny = !loading && Object.keys(days).length > 0;
		return el('div', { className: 'booking-calendar' + (loading ? ' is-loading' : '') }, [
			el('div', { className: 'booking-month' }, [
				el('button', { type: 'button', className: 'booking-nav', disabled: month <= first, 'aria-label': 'Previous month', 'data-key': 'prev', onclick: function() { changeMonth(-1); } }, '‹'),
				el('span', { className: 'booking-month-name' }, monthName(month)),
				el('button', { type: 'button', className: 'booking-nav', disabled: month >= last, 'aria-label': 'Next month', 'data-key': 'next', onclick: function() { changeMonth(1); } }, '›')
			]),
			grid,
			el('p', { className: 'booking-note' }, loading ? 'Checking availability…'
				: hasAny ? 'Outlined days have open times.'
				: month < last ? 'No open times this month. Try the next month.'
				: 'No open times right now. Please send me a message below.')
		]);
	}

	function timePicker() {
		var times = (days && days[date]) || [];
		return el('div', {}, [
			el('p', { className: 'booking-note' }, longDate(date) + ' · times are Eastern Time'),
			el('div', { className: 'booking-times' }, times.map(function(iso) {
				return el('button', {
					type: 'button',
					className: 'booking-time' + (iso === start ? ' is-selected' : ''),
					'aria-pressed': String(iso === start),
					'data-key': 'time-' + iso,
					onclick: function() { start = iso; notice = ''; render(); scrollTo('.booking-step-4'); }
				}, timeLabel(iso, setup.timeZone));
			}))
		]);
	}

	function detailsForm() {
		var formats = session.formats && session.formats.length ? session.formats : ['in-person', 'video', 'phone'],
			error = el('p', { className: 'booking-error', role: 'alert' }),
			submit = el('input', { type: 'submit', className: 'primary', value: 'Book my reading' }),
			form = el('form', { className: 'booking-form', noValidate: true });

		form.appendChild(el('p', { className: 'booking-summary' }, summary(session, start)));
		form.appendChild(el('div', { className: 'fields' }, [
			el('div', { className: 'field' }, [
				el('label', {}, 'How would you like your reading?'),
				el('div', { className: 'booking-formats' }, formats.map(function(f, i) {
					return el('span', {}, [
						el('input', { type: 'radio', id: 'booking-format-' + f, name: 'format', value: f, checked: draft.format ? draft.format === f : i === 0 }),
						el('label', { htmlFor: 'booking-format-' + f }, FORMAT_LABELS[f] || f)
					]);
				}))
			]),
			field('half', 'booking-name', 'Name', el('input', { type: 'text', id: 'booking-name', name: 'name', autocomplete: 'name', required: true, maxLength: 100 })),
			field('half', 'booking-email', 'Email', el('input', { type: 'email', id: 'booking-email', name: 'email', autocomplete: 'email', required: true, maxLength: 200 })),
			field('half', 'booking-phone', 'Phone', el('input', { type: 'tel', id: 'booking-phone', name: 'phone', autocomplete: 'tel', required: true, maxLength: 40 })),
			field('', 'booking-message', 'Anything you would like me to know? (optional)', el('textarea', { id: 'booking-message', name: 'message', rows: 3, maxLength: 2000 })),
			// Honeypot: hidden from people, bots fill it in.
			el('div', { className: 'booking-hp', 'aria-hidden': 'true' }, [
				el('label', { htmlFor: 'booking-website' }, 'Website'),
				el('input', { type: 'text', id: 'booking-website', name: 'website', tabIndex: -1, autocomplete: 'off' })
			])
		]));
		form.appendChild(error);
		form.appendChild(el('ul', { className: 'actions' }, [el('li', {}, submit)]));

		// Put back anything typed before the steps were redrawn, and remember new typing.
		['name', 'email', 'phone', 'message'].forEach(function(name) {
			if (draft[name]) form.querySelector('[name="' + name + '"]').value = draft[name];
		});
		form.oninput = form.onchange = function(e) { if (e.target.name !== 'website') draft[e.target.name] = e.target.value; };

		function value(name) { return form.querySelector('[name="' + name + '"]').value; }

		form.onsubmit = function(e) {
			e.preventDefault();
			var data = {
				session: session.id,
				start: start,
				format: (form.querySelector('input[name="format"]:checked') || {}).value,
				name: value('name'),
				email: value('email'),
				phone: value('phone'),
				message: value('message'),
				website: value('website')
			};
			if (!data.name.trim()) return showError('Please enter your name.');
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return showError('Please enter a valid email address.');
			if (data.phone.replace(/\D/g, '').length < 7) return showError('Please enter your phone number.');

			submit.disabled = true;
			submit.value = 'Booking…';
			error.textContent = '';

			fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
				.then(function(res) { return res.json().then(function(body) { return { status: res.status, body: body }; }); })
				.then(function(res) {
					if (res.status === 201) return booked(res.body.booking, data);
					if (res.body && res.body.error === 'taken') {
						start = null;
						notice = res.body.message;
						loadMonth();
						scrollTo('.booking-error');
						return;
					}
					showError((res.body && (res.body.message || res.body.error)) || 'Something went wrong. Please try again.');
				})
				.catch(function() { showError('Something went wrong. Please try again, or send me a message below.'); });

			function showError(text) {
				error.textContent = text;
				submit.disabled = false;
				submit.value = 'Book my reading';
			}
		};
		return form;
	}

	function booked(booking, data) {
		var when = summary(session, booking.start);
		notifyHaley(data, whenText(booking.start));
		if (window.gtag) gtag('event', 'conversion', { send_to: 'AW-10870091583/KL2DCJLiiLYDEL_eob8o' });

		clear(app);
		app.appendChild(el('div', { className: 'booking-done' }, [
			el('h2', {}, 'You\'re booked'),
			el('p', { className: 'when' }, when + ' · ' + (FORMAT_LABELS[data.format] || data.format)),
			el('p', {}, 'Thank you, ' + data.name.trim() + '. I will reach out at ' + data.email.trim() +
				' before your reading with the details. If you need to change or cancel, just send me a message.'),
			el('button', { type: 'button', className: 'button', onclick: function() {
				session = null; date = null; start = null; days = {}; draft.message = ''; render();
			} }, 'Book another')
		]));
		scrollTo('.booking-done');
	}

	// Sends the booking through the hidden Netlify form so it arrives in Haley's email.
	function notifyHaley(data, when) {
		var fields = {
			'form-name': 'booking',
			name: data.name,
			email: data.email,
			phone: data.phone,
			session: session.title,
			when: when,
			format: FORMAT_LABELS[data.format] || data.format,
			message: data.message
		};
		var body = Object.keys(fields).map(function(k) {
			return encodeURIComponent(k) + '=' + encodeURIComponent(fields[k] || '');
		}).join('&');
		fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
			.catch(function(error) { console.warn('booking email:', error); });
	}

	// ---------- data

	function changeMonth(delta) {
		var p = month.split('-').map(Number),
			d = new Date(Date.UTC(p[0], p[1] - 1 + delta, 1));
		month = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
		date = null; start = null;
		loadMonth();
	}

	function loadMonth() {
		var token = ++loadToken,
			p = month.split('-').map(Number),
			from = month + '-01',
			to = month + '-' + pad(new Date(Date.UTC(p[0], p[1], 0)).getUTCDate());
		if (from < setup.firstDate) from = setup.firstDate;
		if (to > setup.lastDate) to = setup.lastDate;

		days = null;
		render();
		fetch(API + '?session=' + encodeURIComponent(session.id) + '&from=' + from + '&to=' + to)
			.then(function(res) { return res.json(); })
			.then(function(data) {
				if (token !== loadToken) return;
				days = (data && data.days) || {};
				if (date && !days[date]) { date = null; start = null; }
				render();
			})
			.catch(function() {
				if (token !== loadToken) return;
				days = {};
				render();
			});
	}

	// ---------- formatting

	function summary(s, iso) {
		return s.title + ' · ' + whenText(iso);
	}

	function whenText(iso) {
		var text = longDate(dateIn(iso, setup.timeZone)) + ' at ' + timeLabel(iso, setup.timeZone) + ' Eastern',
			local = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (local && local !== setup.timeZone && timeLabel(iso, local) !== timeLabel(iso, setup.timeZone))
			text += ' (' + timeLabel(iso, local) + ' your time)';
		return text;
	}

	function timeLabel(iso, timeZone) {
		return new Date(iso).toLocaleTimeString('en-US', { timeZone: timeZone, hour: 'numeric', minute: '2-digit' });
	}

	function dateIn(iso, timeZone) {
		return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
	}

	function longDate(key) {
		var p = key.split('-').map(Number);
		return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
	}

	function monthName(key) {
		var p = key.split('-').map(Number);
		return new Date(Date.UTC(p[0], p[1] - 1, 1)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
	}

	// ---------- tiny DOM helpers

	function field(width, id, label, input) {
		return el('div', { className: 'field' + (width ? ' ' + width : '') }, [el('label', { htmlFor: id }, label), input]);
	}

	function el(tag, props, children) {
		var node = document.createElement(tag);
		Object.keys(props || {}).forEach(function(key) {
			var value = props[key];
			if (key.indexOf('-') > 0 || key === 'role') node.setAttribute(key, value);
			else node[key] = value;
		});
		[].concat(children === undefined ? [] : children).forEach(function(child) {
			if (child === null || child === undefined) return;
			node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
		});
		return node;
	}

	function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
	function pad(n) { return (n < 10 ? '0' : '') + n; }
	function scrollTo(selector, block) {
		var target = root.querySelector(selector),
			still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (target && target.scrollIntoView) target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: block || 'start' });
	}

})();
