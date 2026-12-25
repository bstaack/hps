/*
	Fills gallery.html with the photos in galleryImages/<folder>, chosen by ?folder= in the address.
	Each folder has web/ (800px wide, shown on the page) and large/ (opened full screen).
	The numbers are the height of each web/ photo, so the page doesn't jump while they load.
*/
(function($) {

	var titles = { wedding: 'Weddings', portraits: 'Portraits', family: 'Family', couples: 'Couples', other: 'Other' },
		heights = {
			wedding: [533, 1204, 531, 1204, 1204, 1204, 533, 533, 533, 1200, 533, 533],
			portraits: [1204, 1200, 533, 1204, 531, 533, 1200, 1200, 1200, 533, 1200, 1172],
			family: [531, 533, 533, 533, 533, 533, 1200, 553, 1200, 533, 533, 533],
			couples: [1204, 531, 533, 1204, 533, 1200, 533, 533, 1200, 533, 533, 533],
			other: [1204, 531, 1204, 1204, 1204, 1204, 531, 533, 533, 533, 533, 533]
		},
		wanted = new URLSearchParams(location.search).get('folder'),
		folder = titles.hasOwnProperty(wanted) ? wanted : 'wedding';

	document.title = titles[folder] + ' | Haley Staack Photography';
	$('#gallery-title').text(titles[folder]);
	$('#gallery-nav a[href$="=' + folder + '"]').attr('aria-current', 'page');

	$.each(heights[folder], function(i, height) {
		var name = '/' + (i + 1) + '.webp',
			label = titles[folder] + ', photo ' + (i + 1);
		$('<a>', { href: 'galleryImages/' + folder + '/large' + name })
			.append($('<img>').attr({ width: 800, height: height, alt: label, loading: i < 4 ? 'eager' : 'lazy', src: 'galleryImages/' + folder + '/web' + name }))
			.appendTo('.gallery');
	});

	$('.gallery a').simpleLightbox({ showCounter: false, animationSpeed: 200, captions: false });

})(jQuery);
