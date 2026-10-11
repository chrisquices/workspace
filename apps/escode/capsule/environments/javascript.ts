import type { CapsuleEnvironment } from '../environment'

export const javascript: CapsuleEnvironment = {
  id: 'javascript',
  name: 'JavaScript',
  workspaceKey: 'environment:javascript',
  packages: { runtime: 'wasmer/edgejs-quickjs@=0.2.5' },
  network: true,
  transientDirectories: ['node_modules', '.cache', 'dist'],
  run: ({ entrypoint, workspace }) => ({
    package: 'runtime',
    command: 'node',
    args: [entrypoint],
    cwd: workspace,
  }),
  warmup: {
    package: 'runtime',
    command: 'node',
    args: ['-e', 'require("node:fs"); if (1 + 1 !== 2) process.exit(1)'],
    cwd: '/',
  },
  actions: {
    install: {
      label: 'Install packages',
      needsNetwork: true,
      command: {
        package: 'runtime',
        command: 'pnpm',
        args: ['install', '--ignore-scripts', '--reporter=append-only'],
        cwd: '/workspace',
      },
    },
    build: {
      label: 'Build',
      command: { package: 'runtime', command: 'pnpm', args: ['run', 'build'], cwd: '/workspace' },
    },
    serve: {
      label: 'Start server',
      editable: true,
      preview: true,
      command: { package: 'runtime', command: 'pnpm', args: ['run', 'dev'], cwd: '/workspace' },
    },
  },
  fileTypes: [
    { extension: '.js', language: 'javascript', runnable: true },
    { extension: '.cjs', language: 'javascript', runnable: true },
    { extension: '.mjs', language: 'javascript', runnable: true },
    { extension: '.json', language: 'json', runnable: false },
    { extension: '.html', language: 'html', runnable: false },
    { extension: '.css', language: 'css', runnable: false },
    { extension: '.vue', language: 'html', runnable: false },
    { extension: '.svelte', language: 'html', runnable: false },
  ],
  prepareEditor: async () => {},
  template: {
    selectedPath: 'main.cjs',
    files: [
      {
        path: 'main.cjs',
        content: `const fs = require('node:fs');
const text = fs.readFileSync('input.txt', 'utf8');
console.log(text.trimEnd());
fs.writeFileSync('generated.txt', text.toUpperCase());
`,
      },
      { path: 'input.txt', content: 'Hello from Escode!\n' },
      {
        path: 'package.json',
        content:
          JSON.stringify(
            {
              name: 'escode-javascript',
              private: true,
              scripts: { dev: 'node server.cjs' },
              dependencies: { 'is-number': '7.0.0' },
            },
            null,
            2,
          ) + '\n',
      },
      {
        path: 'server.cjs',
        content: `const http = require('node:http');
const fs = require('node:fs');
http.createServer((_request, response) => {
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(fs.readFileSync('index.html'));
}).listen(3000, '0.0.0.0', () => console.log('Server ready on port 3000'));
`,
      },
      {
        path: 'index.html',
        content:
          '<!doctype html>\n<html><head><title>Escode preview</title></head><body><h1>Hello from JavaScript</h1><p>Edit this file, then refresh the preview.</p></body></html>\n',
      },
    ],
  },
}
