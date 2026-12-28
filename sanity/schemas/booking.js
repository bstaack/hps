import {UserIcon} from '@sanity/icons/User'

const formats = [
  {title: 'In person', value: 'in-person'},
  {title: 'Video call', value: 'video'},
  {title: 'Phone call', value: 'phone'},
]

const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-US', {
        timeZone: 'America/New_York',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''

// Bookings are created by the website. Haley can change the status and add notes;
// changing the time here moves the appointment (the website reads start/end).
export default {
  name: 'booking',
  title: 'Booking',
  type: 'document',
  icon: UserIcon,
  fields: [
    {
      name: 'status',
      title: 'Status',
      type: 'string',
      description: 'When the Venmo deposit arrives, change this to Confirmed and press Publish.',
      options: {
        list: [
          {title: 'Waiting for deposit (holds the time)', value: 'pending'},
          {title: 'Confirmed', value: 'booked'},
          {title: 'Cancelled (frees the time slot)', value: 'cancelled'},
        ],
        layout: 'radio',
      },
      initialValue: 'booked',
    },
    {name: 'name', title: 'Name', type: 'string', validation: (rule) => rule.required()},
    {name: 'email', title: 'Email', type: 'string'},
    {name: 'phone', title: 'Phone', type: 'string'},
    {name: 'sessionTitle', title: 'Session', type: 'string'},
    {name: 'sessionType', title: 'Session type', type: 'reference', to: [{type: 'sessionType'}]},
    {name: 'deposit', title: 'Deposit due by Venmo ($)', type: 'number', readOnly: true},
    {name: 'format', title: 'Format', type: 'string', options: {list: formats}},
    {
      name: 'start',
      title: 'Starts',
      type: 'datetime',
      options: {timeStep: 15},
      validation: (rule) => rule.required(),
    },
    {
      name: 'end',
      title: 'Ends',
      type: 'datetime',
      options: {timeStep: 15},
      validation: (rule) =>
        rule.required().custom((end, context) =>
          !end || !context.document?.start || end > context.document.start
            ? true
            : 'Must be after the start',
        ),
    },
    {name: 'message', title: 'Their message', type: 'text', rows: 4, readOnly: true},
    {name: 'privateNotes', title: 'My notes', type: 'text', rows: 4},
    {name: 'createdAt', title: 'Booked on', type: 'datetime', readOnly: true},
  ],
  orderings: [{title: 'Appointment time', name: 'start', by: [{field: 'start', direction: 'asc'}]}],
  preview: {
    select: {name: 'name', start: 'start', session: 'sessionTitle', format: 'format', status: 'status'},
    prepare: ({name, start, session, format, status}) => ({
      title: `${status === 'cancelled' ? '[Cancelled] ' : status === 'pending' ? '[Waiting for deposit] ' : ''}${name || 'No name'}`,
      subtitle: [when(start), session, formats.find((f) => f.value === format)?.title]
        .filter(Boolean)
        .join(' · '),
    }),
  },
}
