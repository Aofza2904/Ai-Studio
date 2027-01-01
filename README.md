# AOFZA AI STUDIO

A single-page Thai AI short-film workspace with per-scene video generation.

## Video generation

- Frontend: `index.html`
- Secure server-side Fal proxy: `api/video.js`
- Model: `minimax/h3-max/text-to-video`
- Each storyboard scene can be submitted independently or all scenes can be queued together.
- Generated MP4 URLs are displayed in the matching scene card.

## Required Vercel environment variable

Add `FAL_KEY` as a **Sensitive** environment variable for Production (and Preview if needed). Never place the key in `index.html` or commit it to GitHub.

1. Open Vercel → Project `aofza-ai-studio` → Settings → Environment Variables.
2. Add key: `FAL_KEY`.
3. Paste an API key created in the Fal dashboard as the value.
4. Select Production (and Preview if desired), save, then redeploy.

The Fal account connected to the video model must also have available credits. The current default is 768P, 8 seconds per scene. Approximate H3 Max rates are $0.05/sec at 480P, $0.08/sec at 768P, and $0.16/sec at 1080P. The page displays an estimate before submitting all scenes.

## Current scope

Per-scene MP4 generation and playback/download links are implemented. Thai voice synthesis, subtitle burn-in, and stitching all scenes into one final movie are not yet implemented.
