import type { CapsuleEnvironment } from '../environment'

export const php: CapsuleEnvironment = {
  id: 'php',
  name: 'PHP',
  workspaceKey: 'environment:php',
  packages: { runtime: 'php/php-32@=8.3.2102' },
  run: ({ entrypoint, workspace }) => ({
    package: 'runtime',
    command: 'php',
    args: [
      '-n',
      '-d',
      'display_errors=stderr',
      '-d',
      'log_errors=0',
      '-d',
      'html_errors=0',
      '-d',
      'output_buffering=0',
      '-d',
      'implicit_flush=1',
      '-f',
      entrypoint,
    ],
    cwd: workspace,
  }),
  warmup: {
    package: 'runtime',
    command: 'php',
    args: [
      '-n',
      '-r',
      'if (PHP_SAPI !== "cli" || !function_exists("file_get_contents")) { exit(1); }',
    ],
    cwd: '/',
  },
  fileTypes: [{ extension: '.php', language: 'php', runnable: true }],
  prepareEditor: () => import('monaco-editor/languages/definitions/php/php'),
  template: {
    selectedPath: 'main.php',
    files: [
      {
        path: 'main.php',
        content: `<?php

$text = file_get_contents("input.txt");
echo $text;
file_put_contents("generated.txt", strtoupper($text));
`,
      },
      { path: 'input.txt', content: 'Hello from Escode!\n' },
    ],
  },
}
