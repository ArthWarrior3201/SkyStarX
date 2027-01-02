# SkyStarX

[Download an installer](https://arthwarrior3201.github.io/SkyStarX/download.html) · [All releases](https://github.com/ArthWarrior3201/SkyStarX/releases)

Experimental desktop assistant for Apple silicon Macs, Windows x64 and Linux x64 (X11). The Mac app is ad hoc signed and unnotarized. Windows and Linux installers are unsigned. OS security controls may block installation.

1. Choose a trusted provider and verify its displayed API destination. Enter a key specific to that service and click Save key. SkyStarX stores encrypted credentials in Electron userData using OS-backed safeStorage. Keep the same OS account, keychain and application data during upgrades. Use Forget to remove a key.
2. Select a vision model. Type a command or save an Google, OpenAI or Groq key for microphone transcription. Choose your voice provider beside Speak. Speak sends up to 30 seconds of audio to the displayed service. Google uses Gemini Flash with WAV audio. Review the transcript.
3. On macOS grant Accessibility and Screen & System Audio Recording permissions and reopen. Use a single monitor for best results. Try “Describe the frontmost window without interacting with it” first.
4. Close private windows and click Run task. **Your entire primary display, command and recent action history go to the selected service.** Charges may apply. Stop from the tray or with Command/Control + Shift + X.

Keep action review enabled. Unchecking it allows automatic clicks and scrolling. Typing and key presses still require approval. Check the active window before approving. Models can misinterpret coordinates and follow malicious instructions visible on screen. Use a test desktop without sensitive accounts. Never approve purchases, credential entry or destructive actions. There is no step limit. Screen sharing and API costs can continue until the model finishes, you stop the task, or an error ends it.

## OpenRouter pricing

Select **Free only** to see the [free router](https://openrouter.ai/docs/guides/routing/routers/free-router) and individual vision models explicitly listed with a `:free` suffix and zero prices. The router chooses a compatible free model automatically. A named route requests that exact model. Free routes still require an OpenRouter key and are subject to availability and rate limits.

**Paid only** includes [TEE routes](https://openrouter.ai/blog/announcements/tee-encrypted-inference/). The `:tee` suffix requests hardware-isolated processing. It does not confer free access.

SkyStarX checks the public OpenRouter models endpoint when you select the provider or click Refresh. It sends no credentials or screen content for this check. Free runs require a fresh zero-price listing and never retry on a paid route. The other providers use the bundled catalog.

## Compatibility

The catalog includes 5,526 entries across 256 providers. Input badges describe model capabilities. The line beneath the badges identifies the screen transport exposed by the selected provider. Microphone transcription is a separate service and screen capture never includes audio.

- [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) accepts images and audio. The direct OpenAI route uses [hosted video reads](https://developers.openai.com/api/docs/guides/tools-video-understanding) in Responses. SkyStarX uploads each silent MP4 with a one-hour expiry and requests deletion after use. If deletion cannot be confirmed the session stops. The OpenRouter model listing currently lacks video input for this model, so that route uses screenshots.
- [Gemini Helium](https://docs.cloud.google.com/gemini/platform/models/gemini/helium) supports images, audio and video. The Google route sends individual JPEG screenshots to generateContent.
- Other entries use a [Models.dev](https://models.dev) snapshot and [OpenRouter model metadata](https://openrouter.ai/api/v1/models). The catalog requires visual input and text input/output. Healthcare, OCR, content safety, generation-only, batch and other specialist entries are filtered by metadata and name. Free labels are based on catalog pricing. Access depends on your account. Inclusion is not an endorsement or a successful API test.

Only the direct Astra video tool records clips. Other models use JPEG screenshots for desktop steps. After each desktop action, SkyStarX waits 800 ms before returning to the capture loop. HTTP 429, 502, 503 and 504 responses get up to four total attempts with exponential backoff and jitter. Live mode uses persistent OpenAI or Gemini WebSockets with JPEG updates on each turn. Gateway support for chat, video URLs, codecs and JSON instructions varies. Live audio transcription can fail to produce valid JSON. Invalid commands halt the session. Real provider sessions and cross-platform desktop actions require further testing.

## Development

Use Node 24 and run `npm ci`, `npm test`, then `npm start`. Build for the current OS with `npm run dist` in a non-synced directory. Run `node catalog.cjs path/to/api.json path/to/openrouter-models.json` with reviewed Models.dev and OpenRouter snapshots to regenerate the catalog. The manual GitHub Actions workflow uploads Linux and Windows installers to v0.1.
