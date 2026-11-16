import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { demo } from './demo-store'

export const services = [
  {
    id: 'python',
    name: 'Python',
    mark: 'Py',
    description: 'Scripts, exercises, and data exploration.',
    color: 'text-amber-300 bg-amber-400/10',
  },
  {
    id: 'vue',
    name: 'Vue',
    mark: 'V',
    description: 'Components and reactive web interfaces.',
    color: 'text-emerald-300 bg-emerald-400/10',
  },
  {
    id: 'svelte',
    name: 'Svelte',
    mark: 'S',
    description: 'Build interactive apps with less code.',
    color: 'text-orange-300 bg-orange-400/10',
  },
  {
    id: 'php',
    name: 'PHP',
    mark: 'php',
    description: 'Server-side fundamentals and scripting.',
    color: 'text-violet-300 bg-violet-400/10',
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    mark: 'JS',
    description: 'Language essentials and Node.js exercises.',
    color: 'text-yellow-300 bg-yellow-400/10',
  },
]

export function useDemoSession() {
  const route = useRoute()
  const session = computed(() =>
    demo.sessions.find((item) => item.id === (route.query.sessionId ?? 'reactive')),
  )
  const title = computed(
    () =>
      session.value?.name ??
      (typeof route.query.topic === 'string' && route.query.topic.trim()
        ? route.query.topic
        : (session.value?.name ?? 'Building reactive interfaces')),
  )
  const selectedServices = computed(() => {
    const requested =
      session.value?.services ??
      (typeof route.query.services === 'string'
        ? route.query.services.split(',')
        : ['vue', 'python'])
    const valid = requested.filter((id) => services.some((service) => service.id === id))
    return valid.length ? valid : ['vue']
  })
  const instructions = computed(
    () =>
      session.value?.instructions ??
      (typeof route.query.instructions === 'string'
        ? route.query.instructions
        : (session.value?.instructions ??
          'Build a counter component. Add increment and decrement buttons, then prevent the count from going below zero.')),
  )
  return { title, selectedServices, instructions }
}

export const demoSources: Record<string, { path: string; language: string; code: string }[]> = {
  vue: [
    {
      path: 'src/App.vue',
      language: 'html',
      code: `<script setup>\nimport { ref } from 'vue'\n\nconst count = ref(0)\n\nfunction increment() {\n  count.value++\n}\n</script>\n\n<template>\n  <main class="counter">\n    <p>Small steps, big ideas.</p>\n    <h1>{{ count }}</h1>\n    <button @click="increment">Add one</button>\n  </main>\n</template>\n`,
    },
    {
      path: 'src/style.css',
      language: 'css',
      code: '.counter {\n  display: grid;\n  place-content: center;\n  gap: 1rem;\n  min-height: 100vh;\n  text-align: center;\n}\n',
    },
    {
      path: 'package.json',
      language: 'json',
      code: '{\n  "name": "my-first-counter",\n  "scripts": { "dev": "vite" },\n  "dependencies": { "vue": "^3.5.0" }\n}\n',
    },
  ],
  python: [
    {
      path: 'main.py',
      language: 'python',
      code: 'def greet(name):\n    return f"Hello, {name}!"\n\nlearners = ["Alex", "Sam", "Jordan"]\n\nfor learner in learners:\n    print(greet(learner))\n',
    },
  ],
  svelte: [
    {
      path: 'src/App.svelte',
      language: 'html',
      code: '<script>\n  let count = $state(0)\n</script>\n\n<main>\n  <h1>{count}</h1>\n  <button onclick={() => count++}>Add one</button>\n</main>\n',
    },
  ],
  php: [
    {
      path: 'index.php',
      language: 'php',
      code: '<?php\n\nfunction greet(string $name): string\n{\n    return "Hello, {$name}!";\n}\n\necho greet("Pragma");\n',
    },
  ],
  javascript: [
    {
      path: 'index.js',
      language: 'javascript',
      code: 'const learners = ["Alex", "Sam", "Jordan"];\n\nfunction greet(name) {\n  return `Hello, ${name}!`;\n}\n\nlearners.forEach((name) => {\n  console.log(greet(name));\n});\n',
    },
  ],
}
