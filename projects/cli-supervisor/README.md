<h1 align="center">Supervisor</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Supervisor" height="100">
</div>

<br />

<p align="center">
    Run local CLI jobs and sessions, schedule workers and stream their results.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-supervisor">What is Supervisor?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Supervisor?

Supervisor runs one local service for your applications. Connect over a private Unix socket or authenticated HTTP on this Mac. Jobs continue if the client disconnects. The CLI processes own their models and caches.

---

## 2. Requirements

### 2.1 Running Supervisor

- Apple silicon with macOS 26 or later.
- An existing private directory owned by your account (mode 700) and trusted CLI executables.

### 2.2 Building from source

- Xcode Command Line Tools with Python 3 and pip.
- Internet access to fetch pinned dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. The signed executable is standalone. Keep the settings and log directory private.

```bash
chmod +x ./dist/supervisor
./dist/supervisor --help
```

---

## 4. Usage

### 4.1 Commands

Build Supervisor.

```bash
./build.sh
```

Select one transport at startup. Start on Unix for a native Mac app, or on HTTP for a client that needs a local web API. Both use the same task objects.

**Settings**

Pass an existing private directory to `--config`. Supervisor creates `supervisor.yaml` there on first launch. It loads an existing file without overwriting it and reports invalid settings. You can also pass an existing YAML file directly. All directories for configuration, logs, sockets and tokens must exist before launch.

The initial configuration uses two workers overall, one per CLI, five seconds of worker idle time and exclusive runs for BGone and SuperMotion. It enables installed tools from sibling CLI projects in the workspace or from beside the standalone executable. Logs go in the configuration directory. Edit the YAML to change paths and settings. The example below shows two entries using relative paths.

```yaml
queue: true
max_workers: 2
log_directory: .
clis:
  greymatter:
    path: ./dist/greymatter
    mode: worker
    enabled: true
    workers: 2
    priority: medium
    exclusive: false
    notify: false
    timeout: 0
    idle_timeout: 0
    worker_idle_timeout_seconds: 5
  hearsay:
    path: ./dist/hearsay
    mode: session
    enabled: true
    workers: 1
    priority: high
    exclusive: false
    notify: false
    timeout: 0
    idle_timeout: 0
```

1. Use the executable name as the key under `clis`. Each enabled CLI is checked once with `--describe` during startup. Check `status` for any unavailable CLIs. A disabled CLI cannot run.
2. Use `job` for a single invocation, `session` for interactive input, or `worker` for GreyMatter, LookAlike, FrameTag or SneakPeek. Workers require `worker_idle_timeout_seconds`. Supervisor passes it as `--idle-timeout-seconds`. Set `0` to exit after the first task or a positive integer to wait that many seconds between tasks. The first task always has 10 seconds to arrive.
3. With `queue: true`, each running job or warm process occupies one of `max_workers` slots and one of its CLI's `workers` slots. An idle worker keeps both until it exits. Sessions use only their own CLI's `workers` limit. With `max_workers: 1`, a HearSay session and one ordinary job can run together. Both contribute to memory use. Memory measurements are advisory.
4. High priority runs first, then medium, then low. Ties follow submission order among eligible tasks. An exclusive task waits for all other processes, including sessions and idle workers, and runs alone. No task shortens a worker's idle timer.
5. With `queue: false`, one ordinary job can run at a time alongside any allowed sessions. Worker CLIs run once and exit. A request that cannot start immediately returns `busy`.
6. `timeout` limits total run time. `idle_timeout` limits time without CLI input or output. Set either to zero to disable it. Both use seconds and apply only to active tasks. `notify: true` adds a notification event after completion.

**Connection**

- Unix uses a private socket directory owned by your account (mode 700). Connect with a stream socket, for example Swift's `NWConnection` with `.unix(path:)`. Send one UTF-8 JSON object per line and read newline-delimited replies. Keep a separate connection open with `{"operation":"subscribe"}` to receive a snapshot and live events.
- HTTP listens on `127.0.0.1` only. Supervisor creates the token file in a private directory if missing. Read the file, trim its trailing newline and send `Authorization: Bearer <token>`. Use `GET /status`, `GET /events` for server-sent events or `POST /command` with `Content-Type: application/json`. For a browser, set the optional top-level `http_origin` to the exact origin, such as `http://localhost:5173`, and use an authenticated fetch stream.
- Treat the socket and token as access to run and configure local executables. The YAML file must be owned by your account and writable only by you. Executable and log paths resolve relative to that file. Use absolute paths for task inputs and outputs.

**Tasks**

Wait for `ready`. Send a unique string ID and place every CLI flag in `options` with its JSON type. Key order does not matter. A worker's ID and options must fit in 64 KiB. Each task runs one command. Nested workers and additional standard input streams are unavailable.

```json
{"operation":"submit","id":"42","cli":"greymatter","priority":"high","options":{"operation":"search","database":"/Users/me/library.sqlite","ids":"all","phrase":"train","visual":true,"text":false,"sound":false,"threshold":0.25}}
```

- Omit `priority` to use the configured value. Set `exclusive` to `true` to request a solo run. A task cannot override a CLI's configured exclusivity.
- Use `{"operation":"priority","id":"42","priority":"low"}` to reprioritize a queued task or `{"operation":"cancel","id":"42"}` to cancel a queued or running task.
- Use `{"operation":"status"}` to inspect processes, occupied slots, the queue, memory and recent completions. Use `{"operation":"task","id":"42"}` for a task and its latest output. Supervisor keeps up to 100 completions in memory. Large results can shorten this history. Disconnecting leaves accepted work running.
- Start HearSay with `{"operation":"submit","id":"voice","cli":"hearsay","options":{"language":"en","temperature":0.75,"silence-ms":400,"interrupt":true}}`. Wait for its `ready` output. Send commands with `{"operation":"input","id":"voice","data":{"op":"quit"}}`.

**Events and logs**

Each reply has `result` and `error`, with exactly one set. Track a task by `result.id` and `result.event`. A task moves from `queued` or `accepted` to `started`, then `finished`. Progress events carry `percent` when available. Each `output` or `error` event carries the original CLI response under `output`. A session can report a recoverable error and continue.

The final state is `succeeded`, `failed`, `crashed`, `cancelled` or `timed_out`. A private JSON Lines file per launch records UTC timestamps, user ID, task options, input metadata, session commands, outputs, start and end times, elapsed milliseconds and resource summaries. Treat logs as private user data. While subscribed, you receive live metrics about once per second, including the RAM still occupied by idle processes. Disk logs omit periodic samples and progress ticks. Memory is measured in bytes. Available memory includes inactive pages. CPU is averaged across the task and can exceed 100% on multiple cores.

**Configuration and shutdown**

Read `{"operation":"config"}`, edit the returned `result.config` object and send it back in full with `operation` set to `configure` and the object under `config`. Supervisor validates the settings and replaces the YAML file atomically. The file is rewritten without comments. Apply the settings with `{"operation":"restart"}` and reconnect after startup.

Use `{"operation":"shutdown"}` to stop. Both shutdown and restart reject new submissions with `draining`, finish accepted tasks and wait for idle workers to exit. End open sessions with their quit commands. The configuration and logs survive restart. The queue and recent history are held in memory.

**Executable path**

```bash
./dist/supervisor
```

Show usage and exit.

```bash
./dist/supervisor --help
```

Print the contract as JSON.

```bash
./dist/supervisor --describe
```

Connect an MCP client to the enabled tools over stdio.

Register Supervisor once in your client. Install each CLI locally and point its YAML entry at its executable. Supervisor reads each enabled CLI's contract and discovers its tools with `tools/list`. The tools keep their original names, arguments and results. Use absolute paths for files. For a folder, repeat the call with `result.next_cursor` in `cursor` to read the next page.

Keep the YAML in a private directory (mode 700). Clients using the same config and user ID share one local queue over a private Unix socket. Jobs continue after a client disconnects. Supervisor exits after the last client leaves, accepted jobs finish and idle workers unload. Reconnect all clients to pick up changes to tools or settings.

Use `supervisor_status` to see availability and task IDs, `supervisor_task` to inspect one task, `supervisor_priority` to change a queued task's priority and `supervisor_cancel` to stop a queued or running task. The MCP interface cannot change settings or shut down the service.

```bash
./dist/supervisor --mcp --config ./private --user-id codex
```

<details>
<summary><strong>mcp parameters</strong></summary>

- `--config` (directory-path) — Existing private directory for supervisor.yaml or an existing YAML file.
- `--user-id` (string) — Application identifier included in events and logs.

</details>

### 4.2 Parameters

<details>
<summary><strong>Shared parameters</strong></summary>

- `--config` (directory-path) — Existing private directory for supervisor.yaml or an existing YAML file.
- `--user-id` (string) — Application identifier included in events and logs.
- `--transport` (string) — Select unix or http.

</details>

<details>
<summary><strong>--transport unix</strong></summary>

- `--socket` (file-path) — Unix socket path in a private directory.

</details>

<details>
<summary><strong>--transport http</strong></summary>

- `--port` (integer) — HTTP port on 127.0.0.1.
- `--token-file` (file-path) — Private file with the HTTP bearer token.

</details>

### 4.3 Examples

<details>
<summary><strong>Listen on a private Unix socket</strong></summary>

```bash
./dist/supervisor \
    --config ./private \
    --user-id paragon \
    --transport unix \
    --socket ./private/supervisor.sock
```

</details>

<details>
<summary><strong>Listen on loopback HTTP</strong></summary>

```bash
./dist/supervisor \
    --config ./private \
    --user-id paragon \
    --transport http \
    --port 8787 \
    --token-file ./private/supervisor.token
```

</details>

---

## 5. Building the Binary

Build Supervisor.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-supervisor)
