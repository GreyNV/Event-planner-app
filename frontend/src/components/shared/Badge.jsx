import clsx from 'clsx'

const variants = {
  green:  'bg-green-100 text-green-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  red:    'bg-red-100 text-red-800',
  blue:   'bg-blue-100 text-blue-800',
  purple: 'bg-purple-100 text-purple-800',
  gray:   'bg-gray-100 text-gray-700',
}

const statusMap = {
  planning:    'blue',
  confirmed:   'green',
  completed:   'green',
  active:      'green',
  cancelled:   'red',
  sent:        'blue',
  responded:   'green',
  parsed:      'green',
  needs_review:'yellow',
  no_response: 'gray',
  pending:     'gray',
  shortlisted: 'blue',
  selected:    'green',
  rejected:    'red',
}

export default function Badge({ label, status, variant }) {
  const colorKey = variant || statusMap[status] || 'gray'
  return (
    <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', variants[colorKey])}>
      {label || status}
    </span>
  )
}
