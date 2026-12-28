import {CalendarIcon} from '@sanity/icons/Calendar'
import {days, formatTime, hoursFields} from './timeOptions.js'

export default {
  name: 'bookingSettings',
  title: 'Booking Settings',
  type: 'document',
  icon: CalendarIcon,
  fields: [
    {
      name: 'bookingsOpen',
      title: 'Online booking is open',
      type: 'boolean',
      description:
        'Turn this off to pause online booking. The Readings page will ask people to send a message instead.',
      initialValue: true,
    },
    {
      name: 'weeklyHours',
      title: 'Weekly hours',
      description:
        'When appointments can start on each day. Add a day more than once for split hours (for example 10-12 and 2-5). Use "Days off & extra hours" for exceptions.',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'weeklyHour',
          fields: [
            {
              name: 'day',
              title: 'Day',
              type: 'string',
              options: {list: days},
              validation: (rule) => rule.required(),
            },
            ...hoursFields,
          ],
          preview: {
            select: {day: 'day', start: 'start', end: 'end'},
            prepare: ({day, start, end}) => ({
              title: days.find((d) => d.value === day)?.title || 'Pick a day',
              subtitle: `${formatTime(start)} - ${formatTime(end)}`,
            }),
          },
        },
      ],
    },
    {
      name: 'bufferMinutes',
      title: 'Break between appointments (minutes)',
      type: 'number',
      initialValue: 15,
      validation: (rule) => rule.required().min(0).max(240),
    },
    {
      name: 'minNoticeHours',
      title: 'Minimum notice (hours)',
      description: 'How far ahead someone has to book. 24 means nobody can book a slot less than a day away.',
      type: 'number',
      initialValue: 24,
      validation: (rule) => rule.required().min(0),
    },
    {
      name: 'maxDaysAhead',
      title: 'How far ahead people can book (days)',
      type: 'number',
      initialValue: 60,
      validation: (rule) => rule.required().min(1).max(365),
    },
    {
      name: 'maxPerDay',
      title: 'Most appointments in one day',
      description: 'Leave empty for no limit.',
      type: 'number',
      validation: (rule) => rule.min(1),
    },
    {
      name: 'venmoUsername',
      title: 'Venmo username for deposits',
      description:
        'Without the @. When this is filled in, new bookings wait for a deposit until you mark them Confirmed. Leave it empty to confirm bookings right away with no deposit.',
      type: 'string',
      validation: (rule) =>
        rule.custom((name) => !name || /^[A-Za-z0-9_-]{3,30}$/.test(name) || 'Only the username, such as Jane-Doe-1'),
    },
    {
      name: 'depositPercent',
      title: 'Deposit (% of the price)',
      description: '50 means half. Only used when a Venmo username is filled in.',
      type: 'number',
      validation: (rule) => rule.min(1).max(100),
    },
  ],
  preview: {prepare: () => ({title: 'Booking Settings'})},
}
