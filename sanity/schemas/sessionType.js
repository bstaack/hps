import {StarIcon} from '@sanity/icons/Star'

export default {
  name: 'sessionType',
  title: 'Session Type',
  type: 'document',
  icon: StarIcon,
  fields: [
    {name: 'title', title: 'Name', type: 'string', validation: (rule) => rule.required()},
    {
      name: 'durationMinutes',
      title: 'Length (minutes)',
      type: 'number',
      validation: (rule) => rule.required().min(5).max(600),
    },
    {name: 'price', title: 'Price', type: 'string', description: 'Shown as written, e.g. "$35".'},
    {name: 'description', title: 'Short description', type: 'text', rows: 3},
    {
      name: 'formats',
      title: 'Offered as',
      type: 'array',
      of: [{type: 'string'}],
      options: {
        list: [
          {title: 'In person', value: 'in-person'},
          {title: 'Video call', value: 'video'},
          {title: 'Phone call', value: 'phone'},
        ],
        layout: 'grid',
      },
      initialValue: ['in-person', 'video', 'phone'],
      validation: (rule) => rule.required().min(1),
    },
    {
      name: 'active',
      title: 'Show on the website',
      type: 'boolean',
      initialValue: true,
    },
    {
      name: 'order',
      title: 'Order on the website',
      description: 'Lower numbers show first.',
      type: 'number',
      initialValue: 10,
    },
  ],
  orderings: [{title: 'Website order', name: 'order', by: [{field: 'order', direction: 'asc'}]}],
  preview: {
    select: {title: 'title', minutes: 'durationMinutes', price: 'price', active: 'active'},
    prepare: ({title, minutes, price, active}) => ({
      title,
      subtitle: [minutes && `${minutes} min`, price, active === false && 'hidden']
        .filter(Boolean)
        .join(' · '),
    }),
  },
}
