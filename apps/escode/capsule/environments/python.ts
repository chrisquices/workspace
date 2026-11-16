import type { CapsuleEnvironment } from '../environment'

export const python: CapsuleEnvironment = {
  id: 'python',
  name: 'Python',
  workspaceKey: 'current',
  packages: { runtime: 'python/python@=3.13.20' },
  run: ({ entrypoint, workspace }) => ({
    package: 'runtime',
    command: 'python',
    args: ['-u', '-B', entrypoint],
    cwd: workspace,
    env: { PYTHONIOENCODING: 'utf-8', PYTHONPATH: workspace, PYTHON_COLORS: '0', NO_COLOR: '1' },
  }),
  warmup: {
    package: 'runtime',
    command: 'python',
    args: ['-I', '-B', '-c', 'from pathlib import Path; assert 1 + 1 == 2'],
    cwd: '/',
  },
  fileTypes: [{ extension: '.py', language: 'python', runnable: true }],
  prepareEditor: () => import('monaco-editor/languages/definitions/python/python'),
  template: {
    selectedPath: 'main.py',
    files: [
      {
        path: 'main.py',
        content: `from pathlib import Path

text = Path("input.txt").read_text()
print(text, end="")
Path("generated.txt").write_text(text.upper())
`,
      },
      { path: 'input.txt', content: 'Hello from Escode!\n' },
    ],
  },
}
