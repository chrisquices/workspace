<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kling AI · Studio</title>
    <style>
        :root {
            --bg: #07070f;
            --surface: #0e0e1c;
            --surface2: #161628;
            --surface3: #1e1e36;
            --border: rgba(255,255,255,0.07);
            --border-hi: rgba(124,106,255,0.5);
            --accent: #7c6aff;
            --accent2: #a855f7;
            --text: #e4e4f0;
            --text-muted: #6e6e90;
            --text-dim: #9090b0;
            --success: #34d399;
            --error: #f87171;
            --radius: 10px;
            --radius-lg: 14px;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
            background: var(--bg);
            color: var(--text);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 2.5rem 1.25rem 5rem;
            background-image: radial-gradient(ellipse 90% 35% at 50% -5%, rgba(124,106,255,0.13) 0%, transparent 65%);
        }

        /* ─── Header ─── */
        header { text-align: center; margin-bottom: 2rem; }

        .logo-row {
            display: inline-flex;
            align-items: center;
            gap: 0.55rem;
            margin-bottom: 0.5rem;
        }

        .logo-mark {
            width: 34px; height: 34px;
            background: linear-gradient(135deg, #7c6aff 0%, #a855f7 100%);
            border-radius: 9px;
            display: flex; align-items: center; justify-content: center;
            font-size: 1rem; flex-shrink: 0;
        }

        h1 {
            font-size: 1.55rem; font-weight: 700; letter-spacing: -0.04em;
            background: linear-gradient(135deg, #c4b5fd 0%, #a78bfa 40%, #818cf8 100%);
            -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
        }

        header p { color: var(--text-muted); font-size: 0.83rem; }

        /* ─── Layout ─── */
        .container { width: 100%; max-width: 680px; display: flex; flex-direction: column; gap: 0.9rem; }

        /* ─── Card ─── */
        .card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--radius-lg);
            padding: 1.35rem 1.5rem;
        }

        .card-label {
            font-size: 0.65rem; font-weight: 600; letter-spacing: 0.12em;
            text-transform: uppercase; color: var(--text-muted); margin-bottom: 1rem;
        }

        /* ─── Creds toggle ─── */
        .creds-header {
            display: flex; align-items: center; justify-content: space-between; cursor: pointer;
            user-select: none;
        }
        .creds-header:hover .cred-toggle { color: var(--text); }
        .cred-toggle { font-size: 0.78rem; color: var(--text-muted); }
        .creds-body { display: none; margin-top: 1rem; }
        .creds-body.open { display: block; }

        /* ─── Mode tabs ─── */
        .tabs {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 4px;
            background: var(--surface2);
            border-radius: var(--radius);
            padding: 4px;
        }

        .tab {
            padding: 0.5rem 0.4rem;
            border-radius: 7px;
            border: none;
            background: none;
            color: var(--text-muted);
            font-family: inherit;
            font-size: 0.8rem;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.15s, color 0.15s;
            text-align: center;
        }

        .tab:hover { color: var(--text-dim); }
        .tab.active { background: var(--surface3); color: var(--text); }

        /* ─── Panes ─── */
        .pane { display: none; }
        .pane.active { display: flex; flex-direction: column; gap: 0.75rem; }

        /* ─── Form elements ─── */
        .field { display: flex; flex-direction: column; gap: 0.3rem; }

        label {
            font-size: 0.78rem; font-weight: 500; color: var(--text-muted);
            display: flex; align-items: center; gap: 0.35rem;
        }

        .opt-badge {
            font-size: 0.66rem; font-weight: 500; letter-spacing: 0.04em;
            background: var(--surface3); border-radius: 4px;
            padding: 0.1rem 0.35rem; color: var(--text-muted);
        }

        input, textarea, select {
            width: 100%;
            background: var(--surface2);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 0.58rem 0.75rem;
            color: var(--text);
            font-family: inherit;
            font-size: 0.875rem;
            line-height: 1.5;
            transition: border-color 0.15s, box-shadow 0.15s;
            outline: none;
            -webkit-appearance: none; appearance: none;
        }

        input:focus, textarea:focus, select:focus {
            border-color: var(--border-hi);
            box-shadow: 0 0 0 3px rgba(124,106,255,0.1);
        }

        input[type="password"] { letter-spacing: 0.04em; }
        input[type="password"]::placeholder { letter-spacing: normal; }

        textarea { resize: vertical; min-height: 88px; }

        select {
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath fill='%236e6e90' d='M5 6L0 0h10z'/%3E%3C/svg%3E");
            background-repeat: no-repeat;
            background-position: right 0.75rem center;
            padding-right: 2.2rem;
            cursor: pointer;
        }

        /* ─── Image / file upload ─── */
        .upload-zone {
            background: var(--surface2);
            border: 1px dashed rgba(255,255,255,0.12);
            border-radius: var(--radius);
            padding: 1.1rem;
            text-align: center;
            cursor: pointer;
            transition: border-color 0.15s, background 0.15s;
        }
        .upload-zone:hover { border-color: var(--accent); background: rgba(124,106,255,0.04); }
        .upload-zone.has-file { border-style: solid; border-color: rgba(124,106,255,0.35); }

        .upload-zone input[type="file"] { display: none; }

        .upload-icon { font-size: 1.4rem; margin-bottom: 0.35rem; }
        .upload-text { font-size: 0.8rem; color: var(--text-muted); }
        .upload-text strong { color: var(--accent); }
        .upload-filename { font-size: 0.78rem; color: var(--success); margin-top: 0.3rem; }

        .or-divider {
            text-align: center; font-size: 0.72rem; color: var(--text-muted);
            position: relative; margin: 0.2rem 0;
        }
        .or-divider::before, .or-divider::after {
            content: ''; position: absolute; top: 50%; width: 42%;
            height: 1px; background: var(--border);
        }
        .or-divider::before { left: 0; }
        .or-divider::after { right: 0; }

        /* ─── Grid ─── */
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
        .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.65rem; }

        /* ─── Toggle row ─── */
        .toggle-btn {
            font-size: 0.77rem; color: var(--accent); cursor: pointer;
            border: none; background: none; padding: 0; font-family: inherit;
            opacity: 0.8; text-align: left;
        }
        .toggle-btn:hover { opacity: 1; }

        .collapsible { display: none; }
        .collapsible.open { display: flex; flex-direction: column; gap: 0.65rem; }

        /* ─── Generate button ─── */
        .generate-btn {
            width: 100%; padding: 0.78rem; margin-top: 0.5rem;
            background: linear-gradient(135deg, #7c6aff 0%, #a855f7 100%);
            color: #fff; border: none; border-radius: var(--radius);
            font-size: 0.92rem; font-weight: 600; font-family: inherit;
            cursor: pointer; letter-spacing: -0.01em;
            display: flex; align-items: center; justify-content: center; gap: 0.5rem;
            transition: opacity 0.15s, transform 0.1s, box-shadow 0.15s;
            box-shadow: 0 4px 20px rgba(124,106,255,0.22);
        }
        .generate-btn:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); box-shadow: 0 6px 24px rgba(124,106,255,0.32); }
        .generate-btn:active:not(:disabled) { transform: translateY(0); }
        .generate-btn:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

        /* ─── Spinner ─── */
        .spinner {
            width: 15px; height: 15px;
            border: 2px solid rgba(255,255,255,0.3);
            border-top-color: #fff; border-radius: 50%;
            animation: spin 0.65s linear infinite; flex-shrink: 0;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ─── Error ─── */
        .error-box {
            display: none; background: rgba(248,113,113,0.07); border: 1px solid rgba(248,113,113,0.18);
            border-radius: var(--radius); padding: 0.7rem 0.85rem;
            font-size: 0.82rem; color: #fca5a5; line-height: 1.55; margin-top: 0.5rem;
        }
        .error-box.show { display: block; }

        /* ─── Info note ─── */
        .info-note {
            background: rgba(124,106,255,0.06); border: 1px solid rgba(124,106,255,0.15);
            border-radius: 8px; padding: 0.55rem 0.75rem;
            font-size: 0.77rem; color: #a78bfa; line-height: 1.5;
        }

        /* ─── Status card ─── */
        .status-card { display: none; }
        .status-card.show { display: block; }

        .status-row { display: flex; align-items: center; gap: 0.6rem; }

        .dot {
            width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
            background: var(--accent);
        }
        .dot.pulsing { animation: pulse 1.3s ease-in-out infinite; }
        .dot.done { background: var(--success); }
        .dot.failed { background: var(--error); }

        @keyframes pulse {
            0%,100% { opacity:1; transform:scale(1); }
            50% { opacity:0.35; transform:scale(0.75); }
        }

        .status-text { font-size: 0.865rem; color: var(--text-muted); }
        .status-text strong { color: var(--text); font-weight: 500; }

        .task-chip {
            display: none; font-family: 'SF Mono','Fira Code',monospace; font-size: 0.7rem;
            background: var(--surface2); border: 1px solid var(--border);
            border-radius: 5px; padding: 0.18rem 0.5rem; color: var(--text-muted);
            margin-top: 0.55rem; width: fit-content;
        }

        .progress-track { height: 2px; background: var(--surface2); border-radius: 99px; margin-top: 0.9rem; overflow: hidden; }
        .progress-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent2)); }
        .progress-fill.indeterminate { width: 30%; animation: slide 1.5s ease-in-out infinite; }
        .progress-fill.done { width: 100%; transition: width 0.4s ease; }
        @keyframes slide { 0% { transform: translateX(-250%); } 100% { transform: translateX(500%); } }

        /* ─── Result ─── */
        .result-card { display: none; }
        .result-card.show { display: block; }

        video { width: 100%; border-radius: var(--radius); background: #000; display: block; max-height: 460px; }

        .result-actions { display: flex; gap: 0.6rem; margin-top: 0.75rem; }

        .btn-ghost {
            flex: 1; padding: 0.55rem 0.7rem;
            background: var(--surface2); border: 1px solid var(--border); border-radius: 8px;
            color: var(--text); font-size: 0.8rem; font-weight: 500; font-family: inherit;
            cursor: pointer; text-align: center; text-decoration: none;
            display: flex; align-items: center; justify-content: center; gap: 0.38rem;
            transition: background 0.12s, border-color 0.12s;
        }
        .btn-ghost:hover { background: var(--surface3); border-color: rgba(255,255,255,0.12); }

        /* ─── Warning banner ─── */
        .warning {
            display: flex; gap: 0.5rem; align-items: flex-start;
            background: rgba(251,191,36,0.05); border: 1px solid rgba(251,191,36,0.12);
            border-radius: 10px; padding: 0.6rem 0.85rem;
            font-size: 0.77rem; color: #fde68a; line-height: 1.55;
        }

        /* ─── Responsive ─── */
        @media (max-width: 480px) {
            .grid-2, .grid-3 { grid-template-columns: 1fr; }
            .tabs { grid-template-columns: repeat(2,1fr); }
            body { padding: 1.75rem 0.9rem 4rem; }
        }
    </style>
</head>
<body>

<header>
    <div class="logo-row">
        <div class="logo-mark">⚡</div>
        <h1>Kling AI Studio</h1>
    </div>
    <p>Text · Image · Reference · Motion Control</p>
</header>

<div class="container">

    <!-- Warning -->
    <div class="warning">
        <span style="flex-shrink:0">⚠</span>
        Credentials are session-only and never persisted. For production use, generate JWT tokens server-side.
    </div>

    <!-- Credentials -->
    <div class="card">
        <div class="creds-header" onclick="toggleCreds()">
            <div class="card-label" style="margin:0">API Credentials</div>
            <span class="cred-toggle" id="creds-toggle-label">Hide ▲</span>
        </div>
        <div class="creds-body open" id="creds-body">
            <div class="grid-2" style="margin-top:1rem">
                <div class="field">
                    <label>Access Key</label>
                    <input type="password" id="access-key" value="A9QnQkyYyGHQRm3KBQdgBHLyKNrd4rHA" autocomplete="off" spellcheck="false">
                </div>
                <div class="field">
                    <label>Secret Key</label>
                    <input type="password" id="secret-key" value="PEyhEKLFQnDtdEJdTeAFnYKFgHgkFM8E" autocomplete="off" spellcheck="false">
                </div>
            </div>
        </div>
    </div>

    <!-- Mode Card -->
    <div class="card">
        <!-- Tabs -->
        <div class="tabs" style="margin-bottom:1.25rem">
            <button class="tab active" onclick="switchTab('t2v', this)">Text to Video</button>
            <button class="tab"        onclick="switchTab('i2v', this)">Image to Video</button>
            <button class="tab"        onclick="switchTab('ref', this)">Reference</button>
            <button class="tab"        onclick="switchTab('mot', this)">Motion Control</button>
        </div>

        <!-- ── Text to Video ── -->
        <div class="pane active" id="pane-t2v">
            <div class="field">
                <label>Prompt</label>
                <textarea id="t2v-prompt" placeholder="Describe the scene, action, and style…" maxlength="2500"></textarea>
            </div>

            <div class="grid-3">
                <div class="field">
                    <label>Model</label>
                    <select id="t2v-model">
                        <option value="kling-v3-0">kling-v3-0</option>
                        <option value="kling-v3-omni">kling-v3-omni</option>
                        <option value="kling-v3">kling-v3</option>
                        <option value="kling-v2-1">kling-v2-1</option>
                        <option value="kling-v1-6">kling-v1-6</option>
                    </select>
                </div>
                <div class="field">
                    <label>Duration</label>
                    <select id="t2v-duration">
                        <option value="5">5 seconds</option>
                        <option value="10">10 seconds</option>
                    </select>
                </div>
                <div class="field">
                    <label>Quality</label>
                    <select id="t2v-mode">
                        <option value="std">std</option>
                        <option value="pro">pro</option>
                    </select>
                </div>
            </div>

            <div class="grid-2">
                <div class="field">
                    <label>Aspect Ratio</label>
                    <select id="t2v-aspect">
                        <option value="16:9">16:9</option>
                        <option value="9:16">9:16</option>
                        <option value="1:1">1:1</option>
                    </select>
                </div>
            </div>

            <button class="toggle-btn" onclick="toggle('t2v-neg', this)">+ Negative prompt</button>
            <div class="collapsible" id="t2v-neg">
                <div class="field">
                    <label>Negative Prompt</label>
                    <input type="text" id="t2v-neg-prompt" placeholder="What to exclude…">
                </div>
            </div>
        </div>

        <!-- ── Image to Video ── -->
        <div class="pane" id="pane-i2v">
            <div class="field">
                <label>Start Frame Image</label>
                <div class="upload-zone" id="i2v-drop" onclick="document.getElementById('i2v-file').click()">
                    <input type="file" id="i2v-file" accept="image/jpeg,image/png,image/webp" onchange="handleFile('i2v-file','i2v-drop','i2v-url','i2v-filename')">
                    <div class="upload-icon">🖼</div>
                    <div class="upload-text"><strong>Click to upload</strong> or drag &amp; drop</div>
                    <div class="upload-text">JPG / PNG / WebP · max 10 MB</div>
                    <div class="upload-filename" id="i2v-filename"></div>
                </div>
                <div class="or-divider">or paste URL</div>
                <input type="text" id="i2v-url" placeholder="https://…" oninput="clearFile('i2v-file','i2v-drop','i2v-filename')">
            </div>

            <div class="field">
                <label>Prompt <span class="opt-badge">optional</span></label>
                <textarea id="i2v-prompt" placeholder="Describe the motion or scene…" style="min-height:68px" maxlength="2500"></textarea>
            </div>

            <div class="grid-3">
                <div class="field">
                    <label>Model</label>
                    <select id="i2v-model">
                        <option value="kling-v3-0">kling-v3-0</option>
                        <option value="kling-v2-1">kling-v2-1</option>
                        <option value="kling-v2">kling-v2</option>
                        <option value="kling-v1-6">kling-v1-6</option>
                        <option value="kling-v1-5">kling-v1-5</option>
                    </select>
                </div>
                <div class="field">
                    <label>Duration</label>
                    <select id="i2v-duration">
                        <option value="5">5 seconds</option>
                        <option value="10">10 seconds</option>
                    </select>
                </div>
                <div class="field">
                    <label>Quality</label>
                    <select id="i2v-mode">
                        <option value="std">std</option>
                        <option value="pro">pro</option>
                    </select>
                </div>
            </div>

            <button class="toggle-btn" onclick="toggle('i2v-tail', this)">+ End frame image</button>
            <div class="collapsible" id="i2v-tail">
                <div class="info-note">The end frame image defines where the video ends — Kling will animate between start and end frames (pro mode).</div>
                <div class="field">
                    <div class="upload-zone" onclick="document.getElementById('i2v-tail-file').click()">
                        <input type="file" id="i2v-tail-file" accept="image/jpeg,image/png,image/webp" onchange="handleFile('i2v-tail-file',this,'i2v-tail-url','i2v-tail-filename')">
                        <div class="upload-icon">🖼</div>
                        <div class="upload-text"><strong>Click to upload</strong> end frame</div>
                        <div class="upload-filename" id="i2v-tail-filename"></div>
                    </div>
                    <div class="or-divider">or paste URL</div>
                    <input type="text" id="i2v-tail-url" placeholder="https://…">
                </div>
            </div>
        </div>

        <!-- ── Reference Video ── -->
        <div class="pane" id="pane-ref">
            <div class="info-note">
                Use <strong>kling-v3-omni</strong> to animate from a reference image with prompt guidance. The reference image anchors the scene; the prompt describes the motion and style.
            </div>

            <div class="field">
                <label>Reference Image</label>
                <div class="upload-zone" onclick="document.getElementById('ref-file').click()">
                    <input type="file" id="ref-file" accept="image/jpeg,image/png,image/webp" onchange="handleFile('ref-file','ref-drop','ref-url','ref-filename')">
                    <div class="upload-icon">🖼</div>
                    <div class="upload-text"><strong>Click to upload</strong> reference image</div>
                    <div class="upload-filename" id="ref-filename"></div>
                </div>
                <div class="or-divider">or paste URL</div>
                <input type="text" id="ref-url" placeholder="https://…" oninput="clearFile('ref-file',null,'ref-filename')">
            </div>

            <div class="field">
                <label>Prompt</label>
                <textarea id="ref-prompt" placeholder="Describe the motion, mood, and style for the generated video…" maxlength="2500"></textarea>
            </div>

            <div class="grid-3">
                <div class="field">
                    <label>Model</label>
                    <select id="ref-model">
                        <option value="kling-v3-0">kling-v3-0</option>
                        <option value="kling-v3-omni">kling-v3-omni</option>
                        <option value="kling-v2-1">kling-v2-1</option>
                    </select>
                </div>
                <div class="field">
                    <label>Duration</label>
                    <select id="ref-duration">
                        <option value="5">5 seconds</option>
                        <option value="10">10 seconds</option>
                    </select>
                </div>
                <div class="field">
                    <label>Quality</label>
                    <select id="ref-mode">
                        <option value="std">std</option>
                        <option value="pro">pro</option>
                    </select>
                </div>
            </div>
        </div>

        <!-- ── Motion Control ── -->
        <div class="pane" id="pane-mot">
            <div class="info-note">
                <strong>Mimic Motion</strong> — upload a portrait image and a motion reference video. Kling transfers the movement to the person in the image.
                This endpoint (<code style="font-family:monospace;font-size:0.75rem">/v1/videos/motion-control</code>) is new and may still be rolling out on some API tiers.
            </div>

            <div class="field">
                <label>Person Image</label>
                <div class="upload-zone" onclick="document.getElementById('mot-img-file').click()">
                    <input type="file" id="mot-img-file" accept="image/jpeg,image/png,image/webp" onchange="handleFile('mot-img-file',this,'mot-img-url','mot-img-filename')">
                    <div class="upload-icon">👤</div>
                    <div class="upload-text"><strong>Click to upload</strong> portrait / character image</div>
                    <div class="upload-text">JPG / PNG · max 10 MB · min 300px</div>
                    <div class="upload-filename" id="mot-img-filename"></div>
                </div>
                <div class="or-divider">or paste URL</div>
                <input type="text" id="mot-img-url" placeholder="https://…">
            </div>

            <div class="field">
                <label>Motion Reference Video <span class="opt-badge">URL only</span></label>
                <input type="text" id="mot-vid-url" placeholder="https://… (3–30 s, mp4/mov)">
            </div>

            <div class="grid-3">
                <div class="field">
                    <label>Model</label>
                    <select id="mot-model">
                        <option value="kling-v3-0">kling-v3-0</option>
                        <option value="kling-v2-6">kling-v2-6</option>
                    </select>
                </div>
                <div class="field">
                    <label>Orientation</label>
                    <select id="mot-orientation">
                        <option value="image">image</option>
                        <option value="video">video</option>
                    </select>
                </div>
                <div class="field">
                    <label>Quality</label>
                    <select id="mot-mode">
                        <option value="std">std</option>
                        <option value="pro">pro</option>
                    </select>
                </div>
            </div>

            <button class="toggle-btn" onclick="toggle('mot-extras', this)">+ Prompt &amp; audio</button>
            <div class="collapsible" id="mot-extras">
                <div class="field">
                    <label>Prompt <span class="opt-badge">optional</span></label>
                    <input type="text" id="mot-prompt" placeholder="Optional scene description…">
                </div>
                <div class="field" style="flex-direction:row;align-items:center;gap:0.5rem">
                    <input type="checkbox" id="mot-audio" style="width:auto;accent-color:var(--accent)">
                    <label for="mot-audio" style="margin:0;cursor:pointer">Keep original audio from reference video</label>
                </div>
            </div>
        </div>

        <!-- Error -->
        <div class="error-box" id="error-box"></div>

        <!-- Generate -->
        <button class="generate-btn" id="generate-btn" onclick="handleGenerate()">
            Generate Video
        </button>
    </div>

    <!-- Status -->
    <div class="card status-card" id="status-card">
        <div class="card-label">Status</div>
        <div class="status-row">
            <div class="dot pulsing" id="status-dot"></div>
            <div class="status-text" id="status-text">Initializing…</div>
        </div>
        <div class="task-chip" id="task-chip"></div>
        <div class="progress-track">
            <div class="progress-fill indeterminate" id="progress-fill"></div>
        </div>
    </div>

    <!-- Result -->
    <div class="card result-card" id="result-card">
        <div class="card-label">Result</div>
        <video id="video-player" controls autoplay loop playsinline></video>
        <div class="result-actions">
            <a class="btn-ghost" id="dl-link" download="kling-video.mp4">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                    <path d="M8 2v9M5 8l3 3 3-3M2 13h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                Download
            </a>
            <button class="btn-ghost" onclick="resetAll()">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                    <path d="M2 8a6 6 0 1 0 1.3-3.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                    <path d="M2 4v4h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                New generation
            </button>
        </div>
    </div>

</div><!-- /container -->

<script>
    // ── JWT ──────────────────────────────────────────────────────────────────

    const b64u = s => btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
    const b64uBuf = buf => { const b = new Uint8Array(buf); let s=''; for(const x of b) s+=String.fromCharCode(x); return b64u(s); };

    async function makeJWT(ak, sk) {
        const now = Math.floor(Date.now()/1000);
        const hdr = b64u(JSON.stringify({alg:'HS256',typ:'JWT'}));
        const pay = b64u(JSON.stringify({iss:ak, exp:now+1800, nbf:now-5}));
        const msg = `${hdr}.${pay}`;
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(sk),
            {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
        const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
        return `${msg}.${b64uBuf(sig)}`;
    }

    // ── API helpers ──────────────────────────────────────────────────────────

    // Empty string = relative URLs proxied through server.js.
    // Falls back to direct when opened as a file (file://).
    const BASE = window.location.hostname ? '' : 'https://api.klingai.com';

    async function apiFetch(path, token, opts={}) {
        const res = await fetch(`${BASE}${path}`, {
            ...opts,
            headers: {'Authorization':`Bearer ${token}`,'Content-Type':'application/json',...(opts.headers||{})}
        });
        let body; try { body = await res.json(); } catch { body = {}; }
        if (!res.ok || (body.code !== undefined && body.code !== 0))
            throw new Error(body.message || `HTTP ${res.status}`);
        return body;
    }

    // ── File helpers ─────────────────────────────────────────────────────────

    const fileData = {}; // key → {name, base64}

    function handleFile(inputId, zoneEl, urlInputId, filenameId) {
        const file = document.getElementById(inputId).files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = e => {
            fileData[inputId] = { name: file.name, base64: e.target.result }; // data:image/...;base64,...
            document.getElementById(filenameId).textContent = '✓ ' + file.name;
            const zone = typeof zoneEl === 'string' ? document.getElementById(zoneEl) : zoneEl?.closest?.('.upload-zone');
            if (zone) zone.classList.add('has-file');
            document.getElementById(urlInputId).value = '';
        };
        reader.readAsDataURL(file);
    }

    function clearFile(inputId, zoneEl, filenameId) {
        delete fileData[inputId];
        document.getElementById(filenameId).textContent = '';
        const zone = typeof zoneEl === 'string' ? document.getElementById(zoneEl) : zoneEl?.closest?.('.upload-zone');
        if (zone) zone.classList.remove('has-file');
    }

    // Returns base64 (without data URI prefix) or URL string, or null if empty
    function getImage(fileInputId, urlInputId) {
        if (fileData[fileInputId]) return fileData[fileInputId].base64.split(',')[1]; // raw base64
        const url = document.getElementById(urlInputId).value.trim();
        return url || null;
    }

    // ── Tab / UI helpers ─────────────────────────────────────────────────────

    let activeTab = 't2v';

    function switchTab(id, btn) {
        document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
        document.getElementById('pane-' + id).classList.add('active');
        btn.classList.add('active');
        activeTab = id;
        clearError();
    }

    function toggleCreds() {
        const body = document.getElementById('creds-body');
        const lbl  = document.getElementById('creds-toggle-label');
        const open = body.classList.toggle('open');
        lbl.textContent = open ? 'Hide ▲' : 'Show ▼';
    }

    function toggle(id, btn) {
        const el = document.getElementById(id);
        const open = el.classList.toggle('open');
        btn.textContent = btn.textContent.replace(/^[+−]/, open ? '−' : '+');
    }

    function showError(msg) {
        const el = document.getElementById('error-box');
        el.textContent = msg; el.classList.add('show');
    }
    function clearError() { document.getElementById('error-box').classList.remove('show'); }

    function setGenerating(on) {
        const btn = document.getElementById('generate-btn');
        btn.disabled = on;
        btn.innerHTML = on ? '<div class="spinner"></div> Generating…' : 'Generate Video';
    }

    function setStatus(html, state) {
        document.getElementById('status-text').innerHTML = html;
        const d = document.getElementById('status-dot');
        d.className = 'dot ' + (state === 'done' ? 'done' : state === 'failed' ? 'failed' : 'pulsing');
    }

    function setProgress(done) {
        const f = document.getElementById('progress-fill');
        f.className = 'progress-fill ' + (done ? 'done' : 'indeterminate');
    }

    function showResult(url) {
        const v = document.getElementById('video-player');
        v.src = url;
        document.getElementById('dl-link').href = url;
        document.getElementById('result-card').classList.add('show');
    }

    function resetAll() {
        clearError();
        setGenerating(false);
        document.getElementById('status-card').classList.remove('show');
        document.getElementById('result-card').classList.remove('show');
        document.getElementById('video-player').src = '';
        document.getElementById('task-chip').style.display = 'none';
    }

    // ── Polling ──────────────────────────────────────────────────────────────

    async function poll(ak, sk, taskId, pollPath) {
        const MAX = 150; let n = 0;
        const tick = async () => {
            try {
                n++;
                if (n > MAX) throw new Error('Timed out after ~12 minutes.');
                const token  = await makeJWT(ak, sk);
                const result = await apiFetch(`${pollPath}/${taskId}`, token);
                const status = result?.data?.task_status;

                if (status === 'succeed') {
                    const url = result?.data?.task_result?.videos?.[0]?.url;
                    if (!url) throw new Error('Task succeeded but no video URL found in response.');
                    setStatus('<strong>Complete</strong> · Video ready', 'done');
                    setProgress(true);
                    showResult(url);
                    setGenerating(false);
                    return;
                }
                if (status === 'failed') {
                    const reason = result?.data?.task_status_msg || 'No details provided.';
                    throw new Error(`Generation failed: ${reason}`);
                }

                setStatus(`<strong>${status === 'processing' ? 'Generating' : 'Queued'}</strong> · ${status}…`, 'processing');
                setTimeout(tick, 5000);
            } catch (err) {
                setStatus('<strong>Error</strong>', 'failed');
                setProgress(true);
                showError(err.message);
                setGenerating(false);
            }
        };
        tick();
    }

    // ── Main handler ─────────────────────────────────────────────────────────

    async function handleGenerate() {
        clearError();
        const ak = document.getElementById('access-key').value.trim();
        const sk = document.getElementById('secret-key').value.trim();
        if (!ak || !sk) { showError('Enter your Access Key and Secret Key.'); return; }

        let endpoint, pollPath, body;

        // ── Build request per mode ────────────────────────────────────────────
        if (activeTab === 't2v') {
            const prompt = document.getElementById('t2v-prompt').value.trim();
            if (!prompt) { showError('Enter a prompt.'); return; }
            endpoint = '/v1/videos/text2video';
            pollPath = '/v1/videos/text2video';
            body = {
                model_name: document.getElementById('t2v-model').value,
                prompt,
                duration: document.getElementById('t2v-duration').value,
                mode: document.getElementById('t2v-mode').value,
                aspect_ratio: document.getElementById('t2v-aspect').value,
            };
            const neg = document.getElementById('t2v-neg-prompt').value.trim();
            if (neg) body.negative_prompt = neg;

        } else if (activeTab === 'i2v') {
            const img = getImage('i2v-file', 'i2v-url');
            if (!img) { showError('Upload or paste a URL for the start frame image.'); return; }
            endpoint = '/v1/videos/image2video';
            pollPath = '/v1/videos/image2video';
            body = {
                model_name: document.getElementById('i2v-model').value,
                image: img,
                duration: document.getElementById('i2v-duration').value,
                mode: document.getElementById('i2v-mode').value,
            };
            const tail = getImage('i2v-tail-file', 'i2v-tail-url');
            if (tail) body.image_tail = tail;
            const prompt = document.getElementById('i2v-prompt').value.trim();
            if (prompt) body.prompt = prompt;

        } else if (activeTab === 'ref') {
            const img    = getImage('ref-file', 'ref-url');
            const prompt = document.getElementById('ref-prompt').value.trim();
            if (!img && !prompt) { showError('Provide at least a reference image or a prompt.'); return; }
            endpoint = '/v1/videos/image2video';
            pollPath = '/v1/videos/image2video';
            body = {
                model_name: document.getElementById('ref-model').value,
                duration: document.getElementById('ref-duration').value,
                mode: document.getElementById('ref-mode').value,
                aspect_ratio: '16:9',
            };
            if (img)    body.image  = img;
            if (prompt) body.prompt = prompt;

        } else if (activeTab === 'mot') {
            const img = getImage('mot-img-file', 'mot-img-url');
            const vid = document.getElementById('mot-vid-url').value.trim();
            if (!img) { showError('Upload or paste a URL for the person image.'); return; }
            if (!vid) { showError('Paste a URL for the motion reference video.'); return; }
            endpoint = '/v1/videos/motion-control';
            pollPath = '/v1/videos/motion-control';
            body = {
                model_name: document.getElementById('mot-model').value,
                human_image: img,
                human_video: vid,
                mode: document.getElementById('mot-mode').value,
                character_orientation: document.getElementById('mot-orientation').value,
            };
            const prompt = document.getElementById('mot-prompt').value.trim();
            if (prompt) body.prompt = prompt;
            if (document.getElementById('mot-audio').checked) body.keep_original_sound = true;
        }

        // ── Fire ─────────────────────────────────────────────────────────────
        document.getElementById('result-card').classList.remove('show');
        setGenerating(true);
        document.getElementById('status-card').classList.add('show');
        setStatus('<strong>Creating task</strong>…', 'processing');
        setProgress(false);

        try {
            const token  = await makeJWT(ak, sk);
            const result = await apiFetch(endpoint, token, {method:'POST', body:JSON.stringify(body)});
            const taskId = result?.data?.task_id;
            if (!taskId) throw new Error('No task_id returned from API.');

            const chip = document.getElementById('task-chip');
            chip.textContent = `task: ${taskId}`;
            chip.style.display = 'block';

            setStatus('<strong>Task created</strong> · Polling for result…', 'processing');
            poll(ak, sk, taskId, pollPath);

        } catch (err) {
            setStatus('<strong>Error</strong>', 'failed');
            setProgress(true);
            let msg = err.message;
            if (err instanceof TypeError && /fetch|network/i.test(msg)) {
                msg = 'Network request failed. Run the proxy server: node server.js — then open http://localhost:3000';
            }
            showError(msg);
            setGenerating(false);
        }
    }

    // Shift+Enter submits from any textarea
    document.querySelectorAll('textarea').forEach(el =>
        el.addEventListener('keydown', e => { if (e.key==='Enter'&&e.shiftKey) { e.preventDefault(); handleGenerate(); } })
    );

    // Drag-and-drop support for upload zones
    document.querySelectorAll('.upload-zone').forEach(zone => {
        zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.borderColor = 'var(--accent)'; });
        zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
        zone.addEventListener('drop', e => {
            e.preventDefault(); zone.style.borderColor = '';
            const file = e.dataTransfer.files[0];
            if (!file || !file.type.startsWith('image/')) return;
            const inp = zone.querySelector('input[type=file]');
            if (!inp) return;
            const dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files;
            inp.dispatchEvent(new Event('change', {bubbles:true}));
        });
    });
</script>
</body>
</html>
