<h1 align="center">HearSay</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="HearSay" height="100">
</div>

<br />

<p align="center">
    Local English dictation, Mac commands and optional speech synthesis.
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

HearSay runs offline in one Apple silicon executable. A terminal or GUI controls the session with newline-delimited JSON. No global keyboard monitoring or background helper is needed.

With commands enabled, the English streaming Zipformer model tracks up to four possible transcripts as you speak. Sherpa-ONNX uses modified beam search from the first audio chunk. Only a final result can trigger an action. Whisper handles dictation, literal text and search queries. It also retries speech when the first transcript has no confident match.

For both voice and JSON commands, BGE-base-en-v1.5 compares the request against the embedded phrase catalog. MiniLM checks the closest match and any close alternatives. HearSay binds quantities, durations, literal text and named targets separately. Uncertain matches and unavailable actions execute nothing. Disabling commands releases Zipformer and both matching models. Qwen3-TTS loads only when you enable speech.

Edit the app names, websites, command examples and recognition hints in [commands.cpp](./src/core/commands.cpp). Run `./build.sh` after editing to regenerate the embedded phrase index and hints.

---

## 2. Requirements

### 2.1 Running HearSay

- Apple silicon Mac running macOS 14 or later
- About 4.04 GB for the executable and 400 MB of temporary space during startup with commands enabled
- Microphone permission for listening and Accessibility permission for dictation and keyboard control

### 2.2 Building from source

- Xcode Command Line Tools, Python 3.11 or later and Internet access for initial downloads
- About 14 GB of free space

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

Supply all five shared flags in order, then every flag for each enabled capability. Use `none` explicitly for an unused speech path. Wait for `ready`, then send one JSON object per line on stdin. Each stdout line contains a `result` or an `error` with an ID and message. EOF closes the session. Keep stdin open while waiting for asynchronous results.

- `{"op":"mic-input-start"}` starts listening. `{"op":"mic-input-stop"}` stops capture. Speech produces `transcript_partial` and `transcript_final`. Only a final transcript can trigger a command. Unrecognized speech executes nothing.
- With diagnostics enabled, `transcriber` identifies the model that returned each transcript. Command events report `matching_ms`. Their `diagnostics` include the embedding query, candidate phrases, BGE similarity, MiniLM relevance and model timings. Similarity and relevance are not probabilities of success. `zipformer_ms` totals streaming decoder work so far, including work done while you spoke. On a final transcript, `elapsed_ms` measures time since the end of speech was detected, including queue time and matching. It excludes the silence interval and command execution.
- `{"op":"configure","enable-commands":true,"commands-silence-ms":256}` updates a running session. Enabling a capability requires all its settings in the same request. Other active settings retain their explicit values. Wait for `configured` or an error before sending another change. Use the launch flag names without leading dashes. Set either speech path to `"none"` to clear it. Disabling speech releases synthesis resources.
- `{"op":"configure","commands-silence-ms":256,"mic-input-silence-ms":400}` sets the silence thresholds for command mode and ordinary transcription or dictation. Each utterance uses the mode and settings in effect when speech starts. The detector checks silence every 32 ms.
- `{"op":"commands-list"}` lists command groups, phrases, bindings and website aliases. `{"op":"commands-match","text":"new tab"}` recognizes without acting. `{"op":"commands-execute","text":"new tab"}` performs a match. Application commands depend on the focused app. Shortcuts assume standard macOS bindings.
- Say a listed app name or alias on its own, such as “Terminal”, “Safari” or “Brave”, to open or focus it. “Spotlight” toggles Spotlight. “Screenshot” captures the screen and “open Screenshot” launches the app. Say “tab” to open a new tab in a supported browser, terminal or Finder. “Press Tab” sends the Tab key.
- In a browser, “close five tabs” and “close tab five times” both request five closes. “Close all tabs” closes the current browser window and its tabs. Other windows stay open.
- “Chrome” on its own opens Chromium if Google Chrome is missing and Chromium is installed. “Google Chrome” and “Chromium” always select the named browser.
- `{"op":"commands-cancel"}` stops ongoing actions and returns `commands_cancelled`. Say “auto scroll down for two minutes”, “faster”, “reverse”, “pause”, “resume” or “stop”. Scrolling follows keyboard focus. Without a duration it continues until stopped.
- Say “open TikTok in Brave Browser” to choose a browser. Without a browser name HearSay uses the focused browser or your default. Say “again”, “two more” or “undo that” for supported actions in the same session.
- `{"op":"dictation-start"}` and `{"op":"dictation-stop"}` enter and leave dictation. While listening, say “Enter Dictation” or “Exit Dictation” as separate utterances. Dictation suspends speech playback and ordinary command recognition. Stable words are inserted in the focused field. Silence ends the mode automatically.
- `{"op":"speech-speak","text":"Hello"}` speaks a reply of 1–8192 UTF-8 bytes. To stream phrases supply the same positive `turn` with each phrase and close it with `{"op":"speech-finish","turn":1}`. Wait for `playback_finished` for the optional saved `audio_path`.
- `{"op":"speech-interrupt"}` cancels playback. Speaking also interrupts playback.
- `{"op":"status"}` returns configuration and session state. `{"op":"quit"}` ends the session.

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
<summary><strong>Shared parameters</strong></summary>

- `--enable-commands` (boolean) — Recognize and perform local Mac commands.
- `--enable-dictation` (boolean) — Allow dictation mode and its two spoken activation phrases.
- `--enable-speech` (boolean) — Load Qwen3-TTS for spoken replies.
- `--enable-diagnostics` (boolean) — Include timing, memory and match diagnostics.
- `--mic-input-silence-ms` (integer) — Milliseconds of silence that end a turn in dictation or transcription-only mode.

</details>

<details>
<summary><strong>--enable-commands true</strong></summary>

- `--commands-silence-ms` (integer) — Milliseconds of silence that end a turn while commands are enabled and dictation is inactive.

</details>

<details>
<summary><strong>--enable-dictation true</strong></summary>

- `--dictation-timeout-seconds` (integer) — Exit dictation after this many silent seconds.

</details>

<details>
<summary><strong>--enable-speech true</strong></summary>

- `--speech-temperature` (number) — Synthesis sampling temperature from 0 to 1.5.
- `--speech-voice-reference` (file-path) — Supply an MP3 or WAV file for voice cloning (first 60 seconds) or none for unconditioned speech.
- `--speech-save-audio` (directory-path) — Supply a directory for completed MP3 replies or none to disable saving.

</details>

### 4.3 Examples

<details>
<summary><strong>Start an English transcription session</strong></summary>

```bash
./dist/hearsay \
    --enable-commands false \
    --enable-dictation false \
    --enable-speech false \
    --enable-diagnostics false \
    --mic-input-silence-ms 400
```

</details>

<details>
<summary><strong>Enable desktop commands and dictation without speech synthesis</strong></summary>

```bash
./dist/hearsay \
    --enable-commands true \
    --enable-dictation true \
    --enable-speech false \
    --enable-diagnostics true \
    --mic-input-silence-ms 400 \
    --commands-silence-ms 256 \
    --dictation-timeout-seconds 60
```

</details>

<details>
<summary><strong>Use all capabilities with diagnostics and a reference voice</strong></summary>

```bash
./dist/hearsay \
    --enable-commands true \
    --enable-dictation true \
    --enable-speech true \
    --enable-diagnostics true \
    --mic-input-silence-ms 400 \
    --commands-silence-ms 256 \
    --dictation-timeout-seconds 60 \
    --speech-temperature 0 \
    --speech-voice-reference voice.wav \
    --speech-save-audio ./replies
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
