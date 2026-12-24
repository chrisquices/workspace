<h1 align="center">HearSay</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="HearSay" height="100">
</div>

<br />

<p align="center">
    Local speech recognition and playback on Apple silicon.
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
    <a href="#1-what-is-hearsay">What is HearSay?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is HearSay?

HearSay runs offline as a single executable. Start it once and send JSON commands from a terminal or another application. The models stay loaded between turns.


---

## 2. Requirements

### 2.1 Running HearSay

- Apple silicon Mac running macOS 14 or later
- 3.58 GB for the executable and 200 MB of temporary space during startup
- Microphone permission for transcription

### 2.2 Building from source

- Xcode Command Line Tools
- Python 3.11 or later with pip
- Internet access for the initial downloads and about 12 GB of free space

---

## 3. Installation

Run `./build.sh` from the project folder to create the standalone executable `dist/hearsay`.

```bash
chmod +x ./dist/hearsay
./dist/hearsay --help
```

---

## 4. Usage

### 4.1 Commands

Build HearSay.

```bash
./build.sh
```

**Session commands**

Launch HearSay with the four required flags shown in [Examples](#43-examples).
Wait for `ready`, then send one JSON object per line on standard input.
HearSay writes one JSON object per line. Each has either a `result` event and null `error`,
or a null `result` and an `error` object with an `id` and `message`.

- `{"op":"start"}` starts microphone input. Wait for `listening`, then read `transcript_partial` and `transcript_final`.
- `{"op":"speak","text":"Hello"}` plays a complete reply. Supply 1–8192 bytes of UTF-8 text. Wait for `playback_finished` for the optional saved `audio_path`.
- `{"op":"speak","turn":1,"text":"Hello"}` queues a phrase for a numbered reply. Use the transcript’s positive turn ID for each phrase.
- `{"op":"finish","turn":1}` closes that numbered reply after the last phrase.
- `{"op":"interrupt"}` cancels the current reply and reports `interrupted`.
- `{"op":"stop"}` stops listening and playback and returns to `idle`.
- `{"op":"quit"}` ends the session and emits `shutdown`.

Session errors include a `turn` when applicable.

**Executable path** (requires `--language`, `--temperature`, `--silence-ms`, and `--interrupt`)

```bash
./dist/hearsay
```

Show usage and exit.

```bash
./dist/hearsay --help
```

Print the CLI contract as JSON.

```bash
./dist/hearsay --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--language` (string) — Language code or auto for detection.
- `--temperature` (number) — Sampling temperature from 0 to 1.5 inclusive.
- `--silence-ms` (integer) — Positive duration of silence in milliseconds.
- `--interrupt` (boolean) — Allow speech to interrupt playback.
- `--reference-voice` (file-path) — Use up to the first 60 seconds of an MP3 or WAV file.
- `--save-audio` (directory-path) — Save each completed reply as an MP3 in this directory.

</details>

### 4.3 Examples

<details>
<summary><strong>Start an English session</strong></summary>

```bash
./dist/hearsay \
    --language en \
    --temperature 0.75 \
    --silence-ms 400 \
    --interrupt true
```

</details>

<details>
<summary><strong>Use a reference voice and save completed replies</strong></summary>

```bash
./dist/hearsay \
    --language en \
    --temperature 0.75 \
    --silence-ms 400 \
    --interrupt true \
    --reference-voice voice.wav \
    --save-audio ./replies
```

</details>

---

## 5. Building the Binary

Build HearSay.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-hearsay)
