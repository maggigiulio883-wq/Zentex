# Zentex 🦝

**📖 Full guide: [GUIDE.md](GUIDE.md)**

A desktop companion for Windows: a little raccoon with a purple headset that lives on your screen, listens, talks back, roasts you, and helps you play and stream.

## What he can do

- **Talk:** say "Hey Zentex", press F8 or click him. Speech goes to Whisper (Groq), the answer is spoken (Fish Audio or the Windows voice).
- **Three personalities:** Frech (roasts you), Chill, Süß. Mood faces, outfits, dancing, walking along the screen.
- **Control your PC:** open and close apps, open links, media keys, and (optional) move the mouse, click and type. Clicks that buy, pay, delete, install or send are always held back until you say yes.
- **See your screen:** answers "Was siehst du?", helps with games (with a web search), roasts you when you die in a game.
- **Codex or Claude Code** — Choose a provider and project in Settings, type “Dev: run the tests” and confirm the details. See [Windows setup](GUIDE.md#6-development-tasks-on-windows).
- **Discord messages** (only after a spoken yes), long-term memory, a mini game (Whack-a-Zentex), a settings window.

## Brains (pick in the settings)

| | used for | cost |
|---|---|---|
| Groq | thinking, listening (Whisper), wake word, web search | free tier |
| Gemini | seeing the screen, finding what to click | free tier |
| Ollama | thinking, on your own PC | free, no limit |
| Claude | thinking | paid |

All keys are entered in the settings window and stored only in `config.json` next to the exe.

## Run it

```powershell
npm install
npm start          # dev
npm run dist       # builds Zentex-Setup.exe (installer, auto-updates) and portable Zentex.exe into dist/
```

Windows 10/11 only (PowerShell helpers for voice, mouse and keyboard). Zentex speaks **English** by default; switch him to **German** under *Settings → Language*.

## Tests

```powershell
node --test                  # logic tests, no network
npx playwright test          # window, settings and app start-up
```

`brain.live.js` and `e2e/hands.spec.js` use real API keys from a config file you point to with `BUDDY_CONFIG`; see the top of each file.

## License

MIT
