import {BlockElementIcon} from '@sanity/icons/BlockElement'
import {formatTime, hoursFields} from './timeOptions.js'

export default {
  name: 'availabilityOverride',
  title: 'Day Off / Extra Hours',
  type: 'document',
  icon: BlockElementIcon,
  fields: [
    {
      name: 'date',
      title: 'Date',
      type: 'date',
      options: {dateFormat: 'ddd, MMM D, YYYY'},
      validation: (rule) => rule.required(),
    },
    {
      name: 'endDate',
      title: 'Through (optional)',
      description: 'For several days in a row, like a vacation. Leave empty for a single day.',
      type: 'date',
      options: {dateFormat: 'ddd, MMM D, YYYY'},
      validation: (rule) =>
        rule.custom((endDate, context) =>
          !endDate || !context.document?.date || endDate >= context.document.date
            ? true
            : 'Must be on or after the first date',
        ),
    },
    {
      name: 'closed',
      title: 'Not available at all',
      type: 'boolean',
      description: 'Turn off to set different hours for these days instead.',
      initialValue: true,
    },
    {
      name: 'hours',
      title: 'Hours on these days',
      description: 'These replace your weekly hours on these days.',
      type: 'array',
      hidden: ({document}) => document?.closed !== false,
      of: [
        {
          type: 'object',
          name: 'hoursRange',
          fields: hoursFields,
          preview: {
            select: {start: 'start', end: 'end'},
            prepare: ({start, end}) => ({title: `${formatTime(start)} - ${formatTime(end)}`}),
          },
        },
      ],
    },
    {name: 'note', title: 'Note to self', type: 'string'},
  ],
  orderings: [{title: 'Date', name: 'date', by: [{field: 'date', direction: 'asc'}]}],
  preview: {
    select: {date: 'date', endDate: 'endDate', closed: 'closed', note: 'note', hours: 'hours'},
    prepare: ({date, endDate, closed, note, hours}) => ({
      title: endDate && endDate !== date ? `${date} to ${endDate}` : date || 'Pick a date',
      subtitle: [
        closed === false
          ? (hours || []).map((h) => `${formatTime(h.start)}-${formatTime(h.end)}`).join(', ') || 'No hours set'
          : 'Day off',
        note,
      ]
        .filter(Boolean)
        .join(' · '),
    }),
  },
}
