# SkyStarX

[Download an installer](https://arthwarrior3201.github.io/SkyStarX/download.html) · [All releases](https://github.com/ArthWarrior3201/SkyStarX/releases)

Experimental desktop assistant for Apple silicon Macs, Windows x64 and Linux x64 (X11). The Mac app is ad hoc signed and unnotarized. Windows and Linux installers are unsigned. OS security controls may block installation.

1. Choose a trusted provider and verify its displayed API destination. Enter a key specific to that service and click Save key. SkyStarX stores encrypted credentials in Electron userData using OS-backed safeStorage. Keep the same OS account, keychain and application data during upgrades. Use Forget to remove a key.
2. Select a vision model. Type a command or save an OpenAI or Groq key for microphone transcription. Speak sends up to 30 seconds of audio to OpenAI if configured, otherwise Groq. Review the transcript.
3. On macOS grant Accessibility and Screen & System Audio Recording permissions and reopen. Use a single monitor for best results. Try “Describe the frontmost window without interacting with it” first.
4. Close private windows and click Run task. **Your entire primary display, command and recent action history go to the selected service.** Charges may apply. Stop from the tray or with Command/Control + Shift + X.

Keep action review enabled. Unchecking it allows automatic clicks and scrolling. Typing and key presses still require approval. Check the active window before approving. Models can misinterpret coordinates and follow malicious instructions visible on screen. Use a test desktop without sensitive accounts. Never approve purchases, credential entry or destructive actions. Each run ends after at most 20 observations.

## Compatibility

The bundled [Models.dev](https://models.dev) snapshot filters for declared visual input plus text input and output. The OpenAI realtime entry is added separately. Free labels reflect catalog pricing and access depends on your account. Provider listing is not an endorsement. The snapshot includes third-party gateways.

OpenAI-compatible chat, Anthropic Messages and Google generateContent adapters send one observation per decision. Image mode sends JPEG frames. Video sends 1.6–6 second WebM clips, with longer windows following scroll and wait actions. Live mode uses persistent OpenAI or Gemini WebSockets with JPEG updates on each turn. Gateway support for chat, video URLs, codecs and JSON instructions varies. Live audio transcription can fail to produce valid JSON. Invalid commands halt the session. Real provider sessions and cross-platform desktop actions require further testing.

## Development

Use Node 24 and run `npm ci`, `npm test`, then `npm start`. Build for the current OS with `npm run dist` in a non-synced directory. Run `node catalog.cjs path/to/api.json` with a reviewed models.dev snapshot to regenerate the catalog. The manual GitHub Actions workflow uploads Linux and Windows installers to v0.1.
