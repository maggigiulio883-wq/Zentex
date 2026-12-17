# Zentex – Guide

## Live conversation

In the main chat window, select **Start live conversation** once. Speak after the listening indicator appears. Zentex pauses the microphone while it transcribes and replies, then automatically listens for the next turn. Replies always appear in the chat and are spoken when a matching local system voice is available.

**Stop live conversation**, **Esc**, or the voice command **“stop live conversation”** ends the session. Leaving the chat, hiding/closing the window, or roughly 45 seconds of silence also ends it. The optional wake word resumes afterward if it was already enabled.

A **Groq API key** is required. Zentex sends detected audio clips for transcription and the recent turns of this session for replies to Groq, even when a different provider is selected for ordinary chat. Zentex does not save the audio. The live mode does not take screenshots, control your desktop, or run coding tasks.


Zentex is a little raccoon with a purple headset who lives on your screen. You talk to him, he answers out loud, roasts you, helps you while gaming, and can control your PC.

Runs on **Windows 10 and 11**. Zentex speaks **English** by default; you can switch him (and his menus) to **German** in the settings under **Language**.

---

## Try the purple pointer

Right-click Zentex and choose **Preview purple pointer** to see it without an API key. With a Gemini key, say “Show me the search box” or “Zeig mir das Suchfeld”. Zentex sends a screenshot of the primary display to Gemini to find the target. His purple arrow highlights it for 14 seconds while your mouse remains free.

To act on the screen, enable mouse and keyboard control and ask separately, for example “Click the search box”. Windows uses your real mouse for this step. Screen recognition can make mistakes.

### Follow a walkthrough

Press **Ctrl+Shift+F8** or choose **Guide me** in chat. Describe your goal, bring the app into view and choose **Compact** to keep the controls on top. Check your primary screen for private information before you share it. The compact panel disappears briefly during capture.

**Share screen and start**, **Next** and **Check again** each request one new primary-screen snapshot for Gemini. Read the instruction beside the purple frame and do the step yourself. Say or type “New goal: change the language” to switch tasks and confirm sharing again. Press **Ctrl+Shift+F8** during a walkthrough to cancel from another app.

## 1. Install

### Option A: ready-made exe (easiest)

1. Download `Zentex.exe` from **Releases**.
2. Put it in its own folder, e.g. `Documents\Zentex`. Zentex saves his settings there too.
3. Double-click `Zentex.exe`.
   - Windows may warn you on the first start ("Windows protected your PC") because the exe is not signed. Click **More info → Run anyway**.
4. Zentex appears in the bottom right, and the settings window opens with a **welcome screen**: enter your **name** (required) and ideally a key right away (see the next section). After saving, Zentex greets you by name.

### Option B: from source

You need [Node.js](https://nodejs.org) (version 20 or newer).

```powershell
git clone https://github.com/maggigiulio883-wq/Zentex.git
cd Zentex
npm install
npm start
```

Build your own exe: `npm run dist` → the file ends up in `dist\Zentex.exe`.

---

## 2. Set up a brain (free)

Zentex needs at least **one** key. Everything is entered in the settings window (right-click Zentex → **Settings …**) and stored only on your PC.

| Key | used for | where to get it |
|---|---|---|
| **Groq** (recommended) | thinking, listening, "Hey Zentex", web search | [console.groq.com](https://console.groq.com) → API Keys |
| **Gemini** | seeing the screen, clicking precisely | [aistudio.google.com](https://aistudio.google.com) → Get API key |
| **Fish Audio** (optional) | a nicer voice | [fish.audio](https://fish.audio) → API Keys |
| **Claude** (optional, paid) | thinking | [console.anthropic.com](https://console.anthropic.com) |

**Recommended:** enter Groq + Gemini and leave "Wer denkt?" (who thinks) on **Automatisch**. Then Groq thinks and Gemini sees.

> Never share your keys and never upload your `config.json`.

### No limits: Ollama (runs on your PC)

1. Install [Ollama](https://ollama.com/download).
2. In PowerShell: `ollama pull qwen3:8b` (about 5 GB).
3. In Zentex's settings, set "Wer denkt?" to **Ollama**.

Ollama needs no key and has no limit, but it is slower (about 10 seconds per answer) and needs a graphics card with about 8 GB. If Ollama is not running, Groq answers automatically.

---

## 3. Talking to Zentex

- Say **"Hey Zentex"**, pause briefly, then say your sentence. Or all at once: "Hey Zentex, open Discord".
- Press **F8** or **click Zentex**, then speak. When you pause briefly, he knows you are done.
- While he thinks, his speech bubble shows what he understood.

**Examples** (in German mode, say the German version):

| you say | Zentex does |
|---|---|
| "Roaste mich" (roast me) | roasts you (lovingly) |
| "Öffne OBS" (open OBS) | starts OBS |
| "Mach lauter" / "Nächstes Lied" (louder / next song) | volume and music |
| "Was siehst du?" (what do you see?) | describes your screen |
| "Wie komm ich an dem Boss vorbei?" (how do I beat this boss?) | looks at the game and searches the web |
| "Klick ins Suchfeld und such nach Minecraft" (click the search box and search for Minecraft) | moves the mouse, clicks, types |
| "Schreib Max auf Discord, dass ich später komme" (tell Max on Discord I'll be late) | reads the message back and sends it **only after your "Ja"** |
| "Merk dir, ich spiele am liebsten Valorant" (remember, my favorite game is Valorant) | remembers it permanently |
| "Zieh dir eine Krone an" (put on a crown) | changes his outfit |
| "Lass Whack-a-Zentex spielen" (let's play Whack-a-Zentex) | starts the mini game |

---

## 4. Mouse controls

- **Drag:** move Zentex
- **Click:** talk to him
- **Double-click:** he dances
- **Right-click:** menu (listen, "what do you see?", mode, Whack-a-Zentex, dance, sleep, settings, quit)

---

## 5. Settings

- **Language:** English or Deutsch. Zentex listens, speaks and shows his menus in this language.

- **Du (You):** your name and "Über dich" (about you). The more Zentex knows about you, the better the roasts.
- **Zentex:** personality (**Frech** = cheeky, **Chill**, **Süß** = sweet) and outfit (hats, glasses, hoodie, bow tie).
- **Stimme (Voice):** Fish Audio key, pick a voice, "Stimme testen" (test voice).
- **Gehirn (Brain):** keys and "Wer denkt?" (who thinks).
- **Funktionen (Features)**, each can be switched on or off:
  - listen for "Hey Zentex"
  - control mouse & keyboard
  - death roasts (while gaming)
  - talk on his own
  - walk around
  - start with Windows
- **Gedächtnis (Memory):** everything Zentex has remembered. You can delete entries or add new ones.

---

## 6. Development tasks on Windows

1. For **Codex**, install Node.js LTS and Git for Windows. Open Command Prompt, run `npm install -g @openai/codex`, then `codex login` and sign in with ChatGPT in the browser. Use an account with Codex access. No OpenAI API key is required. Run `codex` in your project to finish the [official Windows setup](https://developers.openai.com/codex/windows/), including any sandbox or trust prompts. Restart Zentex after installation so it sees the updated PATH.
2. Alternatively, install **Claude Code** and run `claude` in your project to sign in and complete setup.
3. In Zentex settings under **Brain → Development tasks**, choose the provider, choose the project folder and save. This selection is separate from the chat model. Claude Code remains the default. Choose a trusted project, ideally a Git repository.
4. Type **Dev: run the tests** or say **Zentex, lass Codex die Tests starten**. Typed commands work without a chat key. The selected provider applies even if you mention another provider. Review the provider, full path and task in the confirmation dialog. Cancel if any of them is wrong.
5. Keep Zentex open for the result. It reports the CLI’s assessment in chat and by voice. A completed process alone does not count as successful tests. If the result is unclear, inspect the project and run the CLI interactively in that folder.

Zentex passes the task on standard input to `codex exec --json -` or `claude -p --output-format json`. These noninteractive jobs use the CLI’s permissions and sandbox configuration. A working directory alone does not restrict file access. Review your permissions before starting. The CLI may send code and prompts to its provider. If input or approval is required, handle it in the official CLI. A new Zentex request starts a separate job.

**Optional Claude Code voice integration:** choose Claude Code, click **Connect** and restart Claude Code.

**While you use Claude Code yourself** (after **Connect**):
- when Claude finishes, Zentex tells you what it did
- when Claude needs your permission, Zentex says so
- Claude can talk to you through Zentex (`say`) and ask you something out loud and hear your answer (`ask`)


**What Connect changes:** it runs `claude mcp add --transport http --scope user zentex http://127.0.0.1:7865/mcp` and adds two hooks (Stop, Notification) to `%USERPROFILE%\.claude\settings.json`; everything else in that file stays. While Zentex is not running, Claude Code may show a short hook error; that is harmless.

---

## 7. Safety

- Zentex **never** clicks Buy, Pay, Cart, Order, Delete, Install, Send or Submit without your "Ja" (yes). This is built into the code, whichever AI is thinking.
- He sends Discord messages only after your "Ja".
- He does not type passwords or card details.
- Mouse and keyboard control can be switched off completely in the settings.
- Your keys, settings and memories stay on your PC only (`config.json` and `memory.json` next to the exe).

**What is sent to services:** speech snippets go to Groq (Whisper), screenshots when he "looks" go to Gemini or Groq, and your questions go to the brain you picked. With Ollama, the thinking stays entirely on your PC.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| "Mir fehlt mein Gehirn" (I'm missing my brain) | Enter a Groq, Gemini or Claude key in the settings. |
| "Limit aufgebraucht" / "zu viel auf einmal" (limit used up / too much at once) | Groq's free limit was reached. Wait a bit, or set up Ollama. |
| "Gemini ist gerade überlastet" (Gemini is overloaded) | Happens at Google sometimes. Zentex switches to Groq automatically. |
| He doesn't react to "Hey Zentex" | Check that a Groq key is entered and the switch is on. Say "Hey Zentex" clearly, then pause briefly. |
| F8 doesn't work | Another program uses F8. Click Zentex instead. |
| He speaks with the wrong voice | Pick a fixed voice under "Stimme" in the settings. |
| Fish error 402 | No Fish credit. Add `"fishModel": "s2.1-pro-free"` to `config.json`. |
| "Claude Code got stuck" / "'claude' is not recognized" | Install Claude Code, run `claude` once to log in, then restart Zentex. |
| He can't find what to click | Mouse control needs a **Gemini** key. Describe the target more precisely ("der blaue Anmelden-Button oben rechts" – the blue sign-in button top right). |

---

## 9. For developers

```powershell
node --test           # logic tests, no internet
npx playwright test   # windows, settings, game, app start-up
```

Tests with real keys (`brain.live.js`, `e2e/hands.spec.js`) read the keys from a file you point to with `BUDDY_CONFIG`. They never write to the project's `config.json`.

Have fun with Zentex! 🦝


## BugSnap: explain a selected screen area

Press **Ctrl+Shift+F9** on Windows, or right-click the raccoon and choose **BugSnap · Explain selection**. Drag a rectangle around an error or anything you want explained, optionally type a question, and select **Send selection to Gemini**. A Gemini key is required. The preview stays local; only the selected pixels and optional question are sent to Gemini after confirmation. The screenshot is not saved by Zentex. The explanation appears in chat and uses the local Windows voice when it is available. Press **Esc** or **Cancel** to close the selection without sending. If the hotkey is in use, use the right-click menu.
