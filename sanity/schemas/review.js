import {CommentIcon} from '@sanity/icons/Comment'

const statuses = [
  {title: 'Waiting for approval', value: 'new'},
  {title: 'Approved (shows on the website)', value: 'approved'},
  {title: 'Not used', value: 'hidden'},
]

// Sent in from review.html, or added by Haley. Only approved ones show on the website.
export default {
  name: 'review',
  title: 'Review',
  type: 'document',
  icon: CommentIcon,
  fields: [
    {
      name: 'status',
      title: 'Status',
      type: 'string',
      description: 'Choose Approved and press Publish to show this review on the Readings page.',
      options: {list: statuses, layout: 'radio'},
      initialValue: 'new',
      validation: (rule) => rule.required(),
    },
    {name: 'name', title: 'Name shown with the review', type: 'string', validation: (rule) => rule.required()},
    {name: 'text', title: 'Review', type: 'text', rows: 10, validation: (rule) => rule.required()},
    {name: 'email', title: 'Email (never shown on the website)', type: 'string'},
    {name: 'createdAt', title: 'Sent on', type: 'datetime', initialValue: () => new Date().toISOString()},
  ],
  orderings: [{title: 'Newest', name: 'newest', by: [{field: 'createdAt', direction: 'desc'}]}],
  preview: {
    select: {name: 'name', text: 'text', status: 'status'},
    prepare: ({name, text, status}) => ({
      title: `${status === 'approved' ? '' : status === 'hidden' ? '[Not used] ' : '[Waiting] '}${name || 'No name'}`,
      subtitle: text,
    }),
  },
}
