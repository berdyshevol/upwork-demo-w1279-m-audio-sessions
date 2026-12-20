# Solis Session Studio

## Live demo

https://upwork-demo-w1279-m-audio-sessions.vercel.app


A demo of the generation side of Solis: four onboarding answers become a personal guided-visualization script, and every further session steers away from the images already used.

## What it demonstrates

- **Staged generation.** Profile to themes, then themes to a script in four segments (grounding, visualization, affirmation, integration), with a pause length after each line. On the shared model both stages run in one request, because that queue is slow.
- **Anti-repetition.** Themes and opening lines of the last five sessions go into the next prompt. With your own key, returned themes are also checked in code and asked for again if they repeat.
- **Originality panel.** Shows the themes used, the earlier themes avoided, and how the aspiration and tone came through.
- **Fallback that says so.** If the model fails or is unavailable, a seeded script is built from the same profile and labeled as a fallback.
- **Share links.** `/?s=…` carries the compressed profile and script. Nothing is stored on a server.

## Run locally

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Tests (no API key needed, the model is mocked):

```bash
pnpm exec playwright install chromium
pnpm test
```

## AI access

- **Your own key (fast).** Open Settings and choose Anthropic, OpenAI or Google. The key is kept in `localStorage` and the browser calls the provider directly.
- **No key (slow).** If the server has `DEMO_LLM_URL` set, requests go through the author's shared queue by way of `app/api/generate`. If it is unset, you get seeded scripts.

## Where state lives

Session history is a small cookie that lasts 7 days. The current session is in the URL. The server keeps nothing, so any instance can serve any request.

## Not included

Audio or text-to-speech, accounts, a database, payments.
