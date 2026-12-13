// Times offered in the Studio's hour pickers: 7:00 AM to 10:00 PM every 15 minutes.
// Stored as 24-hour "HH:MM" strings, which the booking function reads.
export const timeOptions = []
for (let minutes = 7 * 60; minutes <= 22 * 60; minutes += 15) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  const title = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
  timeOptions.push({title, value})
}

export const days = [
  {title: 'Monday', value: 'mon'},
  {title: 'Tuesday', value: 'tue'},
  {title: 'Wednesday', value: 'wed'},
  {title: 'Thursday', value: 'thu'},
  {title: 'Friday', value: 'fri'},
  {title: 'Saturday', value: 'sat'},
  {title: 'Sunday', value: 'sun'},
]

export const formatTime = (value) => timeOptions.find((t) => t.value === value)?.title || value || '?'

// First and last appointment start times, used by weekly hours and by date overrides.
export const hoursFields = [
  {
    name: 'start',
    title: 'First appointment at',
    type: 'string',
    options: {list: timeOptions},
    validation: (rule) => rule.required(),
  },
  {
    name: 'end',
    title: 'Last appointment at',
    description: 'The latest time an appointment can start.',
    type: 'string',
    options: {list: timeOptions},
    validation: (rule) =>
      rule.required().custom((end, context) =>
        !end || !context.parent?.start || end > context.parent.start
          ? true
          : 'Must be later than the first appointment',
      ),
  },
]
