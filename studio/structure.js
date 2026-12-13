import {CalendarIcon} from '@sanity/icons/Calendar'
import {ClockIcon} from '@sanity/icons/Clock'
import {CloseCircleIcon} from '@sanity/icons/CloseCircle'
import {UserIcon} from '@sanity/icons/User'

// Studio sidebar: upcoming bookings first, then the things Haley edits to set availability.
export const structure = (S) =>
  S.list()
    .title('Readings')
    .items([
      S.listItem()
        .title('Upcoming bookings')
        .icon(UserIcon)
        .child(
          S.documentList()
            .title('Upcoming bookings')
            .schemaType('booking')
            .filter('_type == "booking" && status != "cancelled" && end > now()')
            .defaultOrdering([{field: 'start', direction: 'asc'}]),
        ),
      S.listItem()
        .title('Past bookings')
        .icon(ClockIcon)
        .child(
          S.documentList()
            .title('Past bookings')
            .schemaType('booking')
            .filter('_type == "booking" && status != "cancelled" && end <= now()')
            .defaultOrdering([{field: 'start', direction: 'desc'}]),
        ),
      S.listItem()
        .title('Cancelled bookings')
        .icon(CloseCircleIcon)
        .child(
          S.documentList()
            .title('Cancelled bookings')
            .schemaType('booking')
            .filter('_type == "booking" && status == "cancelled"')
            .defaultOrdering([{field: 'start', direction: 'desc'}]),
        ),
      S.divider(),
      S.listItem()
        .title('Weekly hours & booking settings')
        .icon(CalendarIcon)
        .child(S.document().schemaType('bookingSettings').documentId('bookingSettings')),
      S.documentTypeListItem('availabilityOverride').title('Days off & extra hours'),
      S.documentTypeListItem('sessionType').title('Session types & prices'),
    ])
