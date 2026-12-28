/*
	Online booking for readings. Fills the [data-booking] element on book.html using
	the Netlify function in netlify/functions/booking.mjs, which reads Haley's hours from Sanity.

	Steps: what to book -> (for a reading: how long, then charms or not) -> a day -> a time -> your details -> booked.

	Each length, with and without charms, is its own session type in Sanity. The ones with the ids
	session-<minutes> and session-<minutes>-charms are gathered here under one "Reading" choice.
	Any other session type gets its own choice in the first step.

	book.html?session=reading opens with Reading chosen; a session type's id, such as session-tarot, works too.
	If booking is closed or not set up, the element's fallback text (send a message) shows.
	After a booking, the details are also sent through the hidden Netlify "booking" form,
	so Haley gets an email the same way she does for the contact form.
*/
(function() {

	var root = document.querySelector('[data-booking]');
	if (!root || !window.fetch) return;

	var API = '/.netlify/functions/booking';
	var FORMAT_LABELS = { 'in-person': 'In person', video: 'Video call', phone: 'Phone call' };
	var DEPOSIT_TERMS = 'The deposit goes toward the price of your reading. It is non-refundable, but it moves with you to a new date ' +
		'if you let me know at least 24 hours before your appointment. With less notice, or if you miss your appointment, the deposit is lost.';
	var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	var setup = null,
		choices = [],      // the first step: { id, title, meta, description } plus lengths (Reading) or session
		choice = null,
		length = null,     // { base, charms } for a reading, where charms may be missing
		charms = null,     // true or false once answered
		session = null,    // the session type all of the above comes to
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
			choices = listChoices(setup.sessionTypes);
			openWith(new URLSearchParams(location.search).get('session'));
		})
		.catch(function(error) {
			root.classList.remove('is-loading');
			console.warn('booking:', error);
		});

	// ---------- choosing what to book

	function listChoices(types) {
		var byId = {}, lengths = [], list = [];
		types.forEach(function(s) { byId[s.id] = s; });
		types.forEach(function(s) {
			var part = /^session-\d+(-charms)?$/.exec(s.id);
			if (part && !part[1]) {
				if (!lengths.length) list.push({ id: 'reading', title: 'Reading', lengths: lengths });
				lengths.push({ base: s, charms: byId[s.id + '-charms'] });
			}
			else if (!part || !byId[s.id.replace('-charms', '')])
				list.push({ id: s.id, title: s.title, meta: [s.durationMinutes + ' min', s.price].filter(Boolean).join(' · '), description: s.description, session: s });
		});
		if (lengths.length) {
			lengths.sort(function(a, b) { return a.base.durationMinutes - b.base.durationMinutes; });
			var cheapest = lengths.map(function(l) { return l.base; }).filter(function(s) { return dollars(s.price) !== null; })
					.sort(function(a, b) { return dollars(a.price) - dollars(b.price); })[0],
				reading = list.filter(function(c) { return c.lengths; })[0];
			reading.meta = cheapest ? (lengths.length > 1 ? 'Starting at ' : '') + cheapest.price : '';
			reading.description = 'Mediumship and tarot, ' + lengths.map(function(l) { return l.base.durationMinutes; }).join(' or ') + ' minutes.';
		}
		return list;
	}

	function openWith(id) {
		choices.forEach(function(c) {
			if (c.id === id) choose(c);
			(c.lengths || []).forEach(function(l) {
				if (l.base.id !== id && !(l.charms && l.charms.id === id)) return;
				choice = c;
				if (l.base.id !== id) charms = true;
				chooseLength(l);
			});
		});
		if (!choice) render();
	}

	function choose(c) {
		choice = c;
		if (c.lengths) {
			if (c.lengths.length === 1) return chooseLength(c.lengths[0]);
			settle(length && pick());
			if (!session) scrollTo('.booking-step-length', 'nearest');
		}
		else settle(c.session);
	}

	function chooseLength(l) {
		length = l;
		settle(pick());
		if (!session) scrollTo('.booking-step-charms', 'nearest');
	}

	function chooseCharms(answer) {
		charms = answer;
		settle(pick());
	}

	// The session type for the chosen length and charms, or null while the charms question is open.
	function pick() {
		if (!length.charms) return length.base;
		return charms === null ? null : charms ? length.charms : length.base;
	}

	// Adding or removing charms doesn't change the length, so the day and time already picked still hold.
	function settle(s) {
		var same = s && session && s.durationMinutes === session.durationMinutes,
			picked = same && start;
		session = s || null;
		if (same) render();
		else {
			date = null; start = null; days = {}; notice = '';
			if (session) { month = month || setup.firstDate.slice(0, 7); loadMonth(); }
			else { loadToken++; render(); }
		}
		if (session) scrollTo('.booking-total', picked ? 'nearest' : 'start');
	}

	// ---------- rendering

	function render() {
		var focused = document.activeElement && app.contains(document.activeElement) && document.activeElement.getAttribute('data-key');
		clear(app);
		app.appendChild(step('choice', 'What would you like to book?', choicePicker()));
		if (choice && choice.lengths && choice.lengths.length > 1) app.appendChild(step('length', 'How long would you like?', lengthPicker()));
		if (choice && choice.lengths && length && length.charms) app.appendChild(step('charms', 'Would you like to add Magickal Charms?', charmsPicker()));
		if (session) app.appendChild(el('p', { className: 'booking-total' }, [el('span', {}, sessionName()), el('strong', {}, session.price || '')]));
		if (notice) app.appendChild(el('p', { className: 'booking-error', role: 'alert' }, notice));
		if (session) app.appendChild(step('day', 'Choose a day', calendar()));
		if (session && date) app.appendChild(step('time', 'Choose a time', timePicker()));
		if (session && date && start) app.appendChild(step('details', 'Your details', detailsForm()));

		// Redrawing replaces the button just pressed, so put keyboard focus back on it.
		if (focused) {
			var again = app.querySelector('[data-key="' + focused + '"]');
			if (again) again.focus({ preventScroll: true });
		}
	}

	function step(name, title, body) {
		return el('div', { className: 'booking-step booking-step-' + name }, [
			el('h2', { className: 'booking-step-title' }, title),
			body
		]);
	}

	function option(key, selected, title, meta, description, onclick) {
		return el('button', {
			type: 'button',
			className: 'booking-session' + (selected ? ' is-selected' : ''),
			'aria-pressed': String(selected),
			'data-key': key,
			onclick: onclick
		}, [
			el('span', { className: 'booking-session-title' }, title),
			el('span', { className: 'booking-session-meta' }, meta || ''),
			description ? el('span', { className: 'booking-session-desc' }, description) : null
		]);
	}

	function choicePicker() {
		return el('div', { className: 'booking-sessions' }, choices.map(function(c) {
			return option('choice-' + c.id, choice === c, c.title, c.meta, c.description, function() { choose(c); });
		}));
	}

	function lengthPicker() {
		return el('div', { className: 'booking-sessions' }, choice.lengths.map(function(l) {
			return option('length-' + l.base.durationMinutes, length === l, l.base.durationMinutes + ' minutes', l.base.price, '', function() { chooseLength(l); });
		}));
	}

	function charmsPicker() {
		var before = dollars(length.base.price), after = dollars(length.charms.price),
			extra = before !== null && after !== null ? '+$' + (after - before) : length.charms.price;
		return el('div', {}, [
			el('p', { className: 'booking-info' }, 'After your reading, I put together a charm box of personal spells for the goals that came up in it. ' +
				'Each one is crafted with intention and includes everything you need to begin your magickal work.'),
			el('div', { className: 'booking-sessions' }, [
				option('charms-yes', charms === true, 'Yes, add charms', extra, '', function() { chooseCharms(true); }),
				option('charms-no', charms === false, 'No, just the reading', '', '', function() { chooseCharms(false); })
			])
		]);
	}

	function sessionName() {
		if (!choice.lengths) return session.title;
		return length.base.durationMinutes + ' minute reading' + (session === length.charms ? ' with Magickal Charms' : '');
	}

	// 17.5 -> "$17.50", 30 -> "$30"
	function money(amount) { return '$' + (amount % 1 ? amount.toFixed(2) : amount); }

	// "$35" -> 35, or null if the price is written some other way
	function dollars(price) {
		var m = /^\$(\d+(?:\.\d+)?)$/.exec((price || '').trim());
		return m ? Number(m[1]) : null;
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
				onclick: (function(key) { return function() { date = key; start = null; notice = ''; render(); scrollTo('.booking-step-time', 'nearest'); }; })(key)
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
					onclick: function() { start = iso; notice = ''; render(); scrollTo('.booking-step-details'); }
				}, timeLabel(iso, setup.timeZone));
			}))
		]);
	}

	function detailsForm() {
		var formats = session.formats && session.formats.length ? session.formats : ['in-person', 'video', 'phone'],
			error = el('p', { className: 'booking-error', role: 'alert' }),
			submitText = session.deposit ? 'Hold this time' : 'Book my reading',
			submit = el('input', { type: 'submit', className: 'primary', value: submitText }),
			form = el('form', { className: 'booking-form', noValidate: true });

		form.appendChild(el('p', { className: 'booking-summary' }, summary(start) + (session.price ? ' · ' + session.price : '')));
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
			field('', 'booking-message', 'Tell me a little about yourself and why you would like a reading', el('textarea', { id: 'booking-message', name: 'message', rows: 4, required: true, maxLength: 2000 })),
			// Honeypot: hidden from people, bots fill it in.
			el('div', { className: 'booking-hp', 'aria-hidden': 'true' }, [
				el('label', { htmlFor: 'booking-website' }, 'Website'),
				el('input', { type: 'text', id: 'booking-website', name: 'website', tabIndex: -1, autocomplete: 'off' })
			])
		]));
		if (session.deposit) form.appendChild(el('div', { className: 'booking-deposit' }, [
			el('p', {}, [el('strong', {}, 'A ' + money(session.deposit) + ' deposit by Venmo confirms your appointment.'),
				' You can pay it on the next screen. I will hold this time for you, but it isn\'t confirmed until I receive the deposit.']),
			el('p', {}, DEPOSIT_TERMS)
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
			if (data.message.trim().length < 10) return showError('Please write a sentence or two about yourself and why you would like a reading.');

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
				submit.value = submitText;
			}
		};
		return form;
	}

	function booked(booking, data) {
		var when = summary(booking.start);
		notifyHaley(data, whenText(booking.start), booking.deposit);
		if (window.gtag) gtag('event', 'conversion', { send_to: 'AW-10870091583/KL2DCJLiiLYDEL_eob8o' });

		clear(app);
		app.appendChild(el('div', { className: 'booking-done' }, booking.deposit ? depositDue(booking, data, when) : [
			el('h2', {}, 'You\'re booked'),
			el('p', { className: 'when' }, when + ' · ' + (FORMAT_LABELS[data.format] || data.format)),
			el('p', {}, 'Thank you, ' + data.name.trim() + '. I will reach out at ' + data.email.trim() +
				' before your reading with the details. If you need to change or cancel, just send me a message.'),
			el('button', { type: 'button', className: 'button', onclick: function() {
				choice = null; length = null; charms = null; session = null; date = null; start = null; days = {}; draft.message = ''; render();
			} }, 'Book another')
		]));
		scrollTo('.booking-done');
	}

	// The screen after booking when a deposit is due. The note says who is paying and for when, so Haley can match it.
	function depositDue(booking, data, when) {
		var amount = money(booking.deposit),
			slot = longDate(dateIn(booking.start, setup.timeZone)) + ' at ' + timeLabel(booking.start, setup.timeZone),
			note = ('Deposit for ' + data.name.trim() + ', ' + data.email.trim() + ', ' + slot).slice(0, 280),
			// Tested in the Venmo app: plain spaces show up as "+", non-breaking ones are fine, and an email address
			// leaves the whole note blank. So the link's note has no email and only simple punctuation.
			linkNote = ('Deposit for ' + data.name.trim() + ', ' + slot).replace(/&/g, 'and').replace(/[^\p{L}\p{M}\p{N} .,:'-]/gu, '').replace(/\s+/g, '\u00a0'),
			link = 'https://venmo.com/' + encodeURIComponent(booking.venmo) + '?txn=pay&amount=' + booking.deposit.toFixed(2) + '&note=' + encodeURIComponent(linkNote);
		return [
			el('h2', {}, 'One more step: your deposit'),
			el('p', { className: 'when' }, when + ' · ' + (FORMAT_LABELS[data.format] || data.format)),
			el('p', {}, 'Thank you, ' + data.name.trim() + '. I am holding this time for you. Your appointment isn\'t confirmed until I receive your ' + amount + ' deposit.'),
			el('p', {}, [el('a', { className: 'btn', href: link, target: '_blank', rel: 'noopener' }, 'Pay ' + amount + ' on Venmo')]),
			el('p', {}, ['If the button doesn\'t open Venmo, send ', el('strong', {}, amount), ' to ', el('strong', {}, '@' + booking.venmo),
				' and put this in the note: ', el('strong', {}, note), '. Please keep this page open until you have paid.']),
			el('p', {}, 'Other people may be able to see Venmo notes, so choose Private in Venmo if you would like to keep yours between us.'),
			el('p', {}, 'Once it arrives, I will confirm with you at ' + data.email.trim() + '. If you don\'t use Venmo, or need to change something, just send me a message.'),
			el('p', { className: 'booking-note' }, DEPOSIT_TERMS)
		];
	}

	// Sends the booking through the hidden Netlify form so it arrives in Haley's email.
	function notifyHaley(data, when, deposit) {
		var fields = {
			'form-name': 'booking',
			name: data.name,
			email: data.email,
			phone: data.phone,
			session: session.title,
			when: when,
			format: FORMAT_LABELS[data.format] || data.format,
			deposit: deposit ? money(deposit) + ' by Venmo, not confirmed until it arrives' : '',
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

	function summary(iso) {
		return sessionName() + ' · ' + whenText(iso);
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
