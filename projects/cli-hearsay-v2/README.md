<h1 align="center">HearSay V2</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="HearSay V2" height="100">
</div>

<br />

<p align="center">
    Offline English voice and text commands for macOS.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/ONNX_Runtime-005CED?style=for-the-badge&amp;logo=onnx&amp;logoColor=white" alt="ONNX Runtime" />
    <img height="32" src="https://img.shields.io/badge/MLX-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="MLX" />
    <img height="32" src="https://img.shields.io/badge/Metal-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="Metal" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-hearsay-v2">What is HearSay V2?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is HearSay V2?

HearSay V2 transcribes speech locally with streaming Zipformer and detects speech with Silero. Whole phrases match the active app’s bindings first. For other wording, a classifier checks the BGE embedding for command intent before matching against the examples in [definitions.mm](./src/core/commands/definitions.mm). Only final speech results can start actions.

---

## 2. Requirements

### 2.1 Running HearSay V2

- Apple silicon Mac running macOS 14 or later
- Microphone access for listening and Accessibility for keyboard control

### 2.2 Building from source

- Xcode Command Line Tools, Python 3.11 or later and internet access for first-time dependencies

---

## 3. Installation

Run ./build.sh in the project directory.

```bash
chmod +x ./dist/hearsay-v2
./dist/hearsay-v2 --help
```

---

## 4. Usage

### 4.1 Commands

Build HearSay V2.

```bash
./build.sh
```

Supply all three flags in order. Wait for ready, then send one JSON object per line. Keep stdin open while waiting for results.

- `{"op":"mic-input-start"}` loads the microphone models on first use and listens. `{"op":"mic-input-stop"}` stops listening and keeps them warm.
- `{"op":"commands-list"}` lists phrases and bindings. `{"op":"commands-test-without-execution","text":"new tab"}` matches without acting. `{"op":"commands-execute","text":"new tab"}` runs the match in the focused application.
- `{"op":"commands-cancel"}` cancels active actions. Say “again”, “undo that” or “stop” for supported commands.
- `{"op":"configure","enable-commands":false}` switches to transcription only. Supply any subset of the three launch options without leading dashes to change settings.
- `{"op":"status"}` returns state. `{"op":"quit"}` ends the session.

```bash
./dist/hearsay-v2
```

Show usage and exit.

```bash
./dist/hearsay-v2 --help
```

Print the CLI contract as JSON.

```bash
./dist/hearsay-v2 --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--enable-commands` (boolean) — Match and execute commands. False keeps microphone transcription only.
- `--enable-diagnostics` (boolean) — Include timing, memory and matching details in events.
- `--commands-silence-ms` (integer) — Silence in milliseconds to end a turn, checked every 32 ms.

</details>

### 4.3 Examples

<details>
<summary><strong>Listen for commands after microphone activation</strong></summary>

```bash
./dist/hearsay-v2 \
    --enable-commands true \
    --enable-diagnostics true \
    --commands-silence-ms 192
```

</details>

---

## 5. Building the Binary

Build HearSay V2.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-hearsay-v2)
