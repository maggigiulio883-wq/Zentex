# Zentex - Release Notes

## v1.7.1 (2025-09-16)

### Fixed
- **Error reporting**: `errorLine` now returns `{ spoken, code }` instead of a plain string. All call sites (`recorded` IPC handler, look‑menu think handler, `answer` function) have been updated to display a user‑friendly message and optionally show an error badge.
- **Voice transcription**: The `transcribe` function first attempts Groq + Whisper. When Groq returns an empty result, a 429/401 error, or an invalid key, it falls back to the existing Windows Speech‑Recognition process (`voice.ps1`). This ensures transcription works even without a Groq key.

### Changed
- Updated `package.json` version to **1.7.1**.
- Added `CHANGELOG.md` for future releases.
