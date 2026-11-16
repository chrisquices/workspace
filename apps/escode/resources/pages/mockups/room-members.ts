import { reactive } from 'vue'
import { demo } from './demo-store'
import { demoSources } from './session-demo'
import { workspaceFor } from './mock-work'
const demoMembers = [
  {
    name: 'Sofia Chen',
    initials: 'SC',
    status: 'Working',
    camera: true,
    muted: true,
    color: 'bg-emerald-400/10 text-emerald-300',
  },
  {
    name: 'Jordan Patel',
    initials: 'JP',
    status: 'Needs help',
    camera: true,
    muted: false,
    color: 'bg-amber-400/10 text-amber-300',
  },
  {
    name: 'Maya Torres',
    initials: 'MT',
    status: 'Working',
    camera: true,
    muted: true,
    color: 'bg-violet-400/10 text-violet-300',
  },
  {
    name: 'Leo Martin',
    initials: 'LM',
    status: 'Working',
    camera: false,
    muted: true,
    color: 'bg-sky-400/10 text-sky-300',
  },
  {
    name: 'Emma Wilson',
    initials: 'EW',
    status: 'Needs help',
    camera: true,
    muted: true,
    color: 'bg-rose-400/10 text-rose-300',
  },
  {
    name: 'Noah Kim',
    initials: 'NK',
    status: 'Finished',
    camera: true,
    muted: true,
    color: 'bg-teal-400/10 text-teal-300',
  },
  {
    name: 'Olivia Park',
    initials: 'OP',
    status: 'Working',
    camera: false,
    muted: true,
    color: 'bg-indigo-400/10 text-indigo-300',
  },
  {
    name: 'Sam Rivera',
    initials: 'SR',
    status: 'Finished',
    camera: true,
    muted: true,
    color: 'bg-orange-400/10 text-orange-300',
  },
]
export type RoomMember = {
  id: number
  name: string
  initials: string
  status: string
  camera: boolean
  muted: boolean
  color: string
  service: string
  path: string
  language: string
  code: string
  removed: boolean
  banned: boolean
}
const rooms = reactive<Record<string, RoomMember[]>>({})
export function roomMembersFor(sessionId: string, services: string[]) {
  if (!rooms[sessionId]) {
    const session = demo.sessions.find((item) => item.id === sessionId)
    const people = session?.memberIds
      ? demo.people
          .filter((person) => session.memberIds!.includes(person.id))
          .map((person) => ({
            name: person.name,
            initials: person.initials,
            status: 'Working',
            camera: false,
            muted: true,
            color: 'bg-primary/10 text-primary',
          }))
      : demoMembers
    rooms[sessionId] = people.map((member, index) => {
      const service = services[index % services.length] ?? 'vue'
      const person = demo.people.find((item) => item.name === member.name)
      const source =
        (person ? workspaceFor(sessionId, person.id)[service]?.[0] : undefined) ??
        demoSources[service]?.[0] ??
        demoSources.vue![0]!
      return {
        ...member,
        id: index + 1,
        service,
        path: source.path,
        language: source.language,
        code: source.code,
        removed: false,
        banned: demo.roomBlocks[sessionId]?.includes(member.name) ?? false,
      }
    })
  }
  // Refresh code previews when switching from the student's workspace.
  for (const member of rooms[sessionId]!) {
    const person = demo.people.find((item) => item.name === member.name)
    const file = person
      ? workspaceFor(sessionId, person.id)[member.service]?.find(
          (item) => item.path === member.path,
        )
      : undefined
    if (file) member.code = file.code
  }
  return rooms[sessionId]!
}
export function resetRoomMembers(sessionId: string) {
  delete rooms[sessionId]
}
