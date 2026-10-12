import { demo } from './demo-store'
import { demoSources } from './session-demo'
export function workKey(sessionId: string, person = demo.role === 'instructor' ? 'alex' : 'sam') {
  return `${sessionId}:${person}`
}
export function workspaceFor(sessionId: string, person?: string) {
  const key = workKey(sessionId, person)
  if (!demo.workspaces[key]) demo.workspaces[key] = structuredClone(demoSources)
  return demo.workspaces[key]!
}
export function submitWork(sessionId: string, person = 'sam') {
  const files = workspaceFor(sessionId, person)
  demo.submissions[workKey(sessionId, person)] = {
    files: JSON.parse(JSON.stringify(files)),
    submittedAt: new Date().toLocaleString(),
  }
}
export function reviewFor(sessionId: string, person = 'sam') {
  const key = workKey(sessionId, person)
  if (!demo.reviews[key]) demo.reviews[key] = { draft: '', published: '', notes: '' }
  return demo.reviews[key]!
}

// Completed sample work is separate from live editor drafts.
for (const person of ['sam', 'sofia']) {
  const key = workKey('arrays', person)
  if (!demo.submissions[key]) {
    demo.submissions[key] = {
      submittedAt: 'Yesterday · 2:45 PM',
      files: {
        javascript: [
          {
            path: 'index.js',
            language: 'javascript',
            code: "const products = [{ name: 'Notebook', price: 8 }, { name: 'Pencil', price: 2 }];\n\nconst affordable = products.filter(product => product.price < 20);\nconsole.log(affordable);",
          },
        ],
      },
    }
    const review = reviewFor('arrays', person)
    review.draft = demo.feedback
    review.published = demo.feedback
  }
}
