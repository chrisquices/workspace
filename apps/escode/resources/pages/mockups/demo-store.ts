import { reactive } from 'vue'

export type DemoSession = {
  id: string
  name: string
  description: string
  services: string[]
  status: 'Live' | 'Upcoming' | 'Draft' | 'Completed' | 'Archived'
  scheduledAt?: string
  timezone?: string
  memberIds?: string[]
  waitingRoom?: boolean
  chatEnabled?: boolean
  locked?: boolean
  previousStatus?: DemoSession['status']
  time: string
  duration: string
  video: boolean
  members: number
  instructions: string
}
export type DemoLesson = {
  id: string
  title: string
  service: string
  description: string
  instructions: string
  level: string
}

export const demo = reactive({
  role: 'instructor' as 'instructor' | 'user',
  profile: {
    name: 'Alex Lee',
    email: 'admin@gmail.com',
    bio: 'Learning by building, one small experiment at a time.',
    timezone: 'America/Asuncion',
  },
  studentProfile: {
    name: 'Sam Rivera',
    email: 'user@gmail.com',
    bio: 'Curious about how things work.',
    timezone: 'America/Asuncion',
  },
  workspace: {
    name: 'Pragma classroom',
    description: 'A private space to learn by building.',
    timezone: 'America/Asuncion',
    waitingRoom: true,
    video: true,
    studentChat: true,
    duration: '60',
  },
  editorPreferences: { fontSize: '14', tabSize: '2', wordWrap: true, minimap: false },
  security: { mfa: false },
  revokedInvitations: [] as string[],
  roomBlocks: {} as Record<string, string[]>,
  roomAdmissions: {} as Record<
    string,
    { id: string; name: string; decision: 'Waiting' | 'Admitted' | 'Declined' }[]
  >,
  workspaces: {} as Record<
    string,
    Record<string, { path: string; language: string; code: string }[]>
  >,
  submissions: {} as Record<
    string,
    {
      files: Record<string, { path: string; language: string; code: string }[]>
      submittedAt: string
    }
  >,
  reviews: {} as Record<string, { draft: string; published: string; notes: string }>,
  conversations: {} as Record<string, { id: number; name: string; text: string; time: string }[]>,
  preferences: { reminders: true, feedback: true, sounds: false, compact: false },
  notice: '',
  sessions: [
    {
      id: 'reactive',
      name: 'Building reactive interfaces',
      description: 'Components, state, and your first counter.',
      services: ['vue', 'python'],
      status: 'Live',
      time: 'Today · 10:00 AM',
      duration: '60',
      video: true,
      members: 8,
      instructions:
        'Build a counter component. Add increment and decrement buttons, then prevent the count from going below zero.',
    },
    {
      id: 'functions',
      name: 'Thinking in functions',
      description: 'Break a problem into small, reusable pieces.',
      services: ['python'],
      status: 'Upcoming',
      time: 'Tomorrow · 10:00 AM',
      duration: '60',
      video: true,
      members: 12,
      instructions:
        'Write a reusable greeting function. Try a list of names, then handle an empty name.',
    },
    {
      id: 'fullstack',
      name: 'Your first full-stack app',
      description: 'From a blank file to a working interface.',
      services: ['svelte', 'php'],
      status: 'Draft',
      time: 'Not scheduled',
      duration: '90',
      video: true,
      members: 0,
      instructions: '',
    },
    {
      id: 'arrays',
      name: 'Making sense of arrays',
      description: 'Map, filter, and turn data into something useful.',
      services: ['javascript'],
      status: 'Completed',
      time: 'Yesterday · 2:00 PM',
      duration: '45',
      video: true,
      members: 8,
      instructions: 'Build a list of products and filter it by price.',
    },
  ] as DemoSession[],
  lessons: [
    {
      id: 'counter',
      title: 'Build a reactive counter',
      service: 'vue',
      description: 'A small component with a big lesson in state.',
      instructions:
        '1. Create a count with an initial value of zero.\n2. Add increment and decrement buttons.\n3. Prevent negative values.\n\nStretch goal: add a reset button and a keyboard shortcut.',
      level: 'Beginner',
    },
    {
      id: 'greetings',
      title: 'Functions that do one thing well',
      service: 'python',
      description: 'Parameters, return values, and readable code.',
      instructions:
        'Write a greeting function that accepts a name. Call it for three people. What should happen for an empty name?',
      level: 'Beginner',
    },
    {
      id: 'lists',
      title: 'From arrays to interfaces',
      service: 'javascript',
      description: 'Transform a dataset into a useful product list.',
      instructions:
        'Create a product array. Filter by price, sort by name, and calculate the total.',
      level: 'Intermediate',
    },
    {
      id: 'svelte-state',
      title: 'A little Svelte, a lot of interaction',
      service: 'svelte',
      description: 'Make a task list with reactive state.',
      instructions:
        'Build a task list. Add new tasks, mark them complete, and show the remaining count.',
      level: 'Beginner',
    },
  ] as DemoLesson[],
  people: [
    {
      id: 'sofia',
      name: 'Sofia Chen',
      email: 'sofia@example.test',
      role: 'Student',
      status: 'Active',
      sessions: 6,
      initials: 'SC',
    },
    {
      id: 'jordan',
      name: 'Jordan Patel',
      email: 'jordan@example.test',
      role: 'Student',
      status: 'Active',
      sessions: 5,
      initials: 'JP',
    },
    {
      id: 'maya',
      name: 'Maya Torres',
      email: 'maya@example.test',
      role: 'Student',
      status: 'Active',
      sessions: 6,
      initials: 'MT',
    },
    {
      id: 'alex',
      name: 'Alex Lee',
      email: 'admin@gmail.com',
      role: 'Instructor',
      status: 'Active',
      sessions: 12,
      initials: 'AL',
    },
    {
      id: 'sam',
      name: 'Sam Rivera',
      email: 'user@gmail.com',
      role: 'Student',
      status: 'Active',
      sessions: 3,
      initials: 'SR',
    },
    {
      id: 'leo',
      name: 'Leo Martin',
      email: 'leo@example.test',
      role: 'Student',
      status: 'Invited',
      sessions: 0,
      initials: 'LM',
    },
  ],
  notifications: [
    {
      id: 1,
      title: 'Your session is ready',
      body: 'Building reactive interfaces is live. Your students are joining.',
      time: 'Now',
      read: false,
      to: '/mockups/sessions/reactive',
    },
    {
      id: 2,
      title: 'Feedback to review',
      body: 'The recap for Making sense of arrays is ready.',
      time: '1 hour ago',
      read: false,
      to: '/mockups/session/review?sessionId=arrays',
    },
    {
      id: 3,
      title: 'Sofia joined your workspace',
      body: 'Sofia accepted her invitation and is ready to learn.',
      time: 'Yesterday',
      read: true,
      to: '/mockups/people',
    },
  ],
  feedback:
    'Good use of small, focused functions. Next time, try naming the intermediate values so each step is easier to follow.',
  notes: '',
})

export function sessionQuery(session: DemoSession) {
  return {
    sessionId: session.id,
    topic: session.name,
    services: session.services.join(','),
    instructions: session.instructions,
    duration: session.duration,
    video: String(session.video),
  }
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const scheduled = demo.sessions.find((session) => session.id === 'functions')!
const tomorrow = new Date()
tomorrow.setDate(tomorrow.getDate() + 1)
tomorrow.setHours(10, 0, 0, 0)
scheduled.scheduledAt = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}T10:00`
for (const session of demo.sessions) {
  session.waitingRoom = true
  session.chatEnabled = true
}
