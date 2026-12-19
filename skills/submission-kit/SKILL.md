---
name: submission-kit
description: Make the materials of a competition or showcase submission for this app — a narrated demo video (real screens recorded from a demo server, synthesized narration, subtitles that are the narration itself, laser pointer, size and silence checks) and a paged description document (PDF with real screenshots and diagrams), in Korean and English. Use when someone says "제출 자료", "출품", "시연 영상", "데모 영상", "나레이션", "설명서", "설명 자료", "submission", "demo video", "description PDF", or asks to rebuild or revise what is under submissions/.
---

# submission-kit — the demo video and the description document of a submission

One submission is one folder, `submissions/<id>/`. The worked example is `submissions/langchain-personal-agent-2026/`:

| File | What it is | Built by |
|---|---|---|
| `description.pdf`, `description.en.pdf` | The description document (10 pages) | `build/description.cjs` from `build/pages.<lang>.cjs` |
| `demo.mp4`, `demo.en.mp4` | The demo video (under 3 minutes, under 2 MB) | `build/video/make.sh` with the scripts of this skill |
| `build/video/narration.json` | Narration, one list of sentences per scene and language | written by hand, reviewed before recording |
| `build/video/scene.cjs` | What happens on screen during each narration segment | written per submission |
| `README.md`, `README.en.md`, `submission.json` | The submission page and its metadata | written by hand |

Everything shown must be the real app. Say in the materials what was replayed from records and what was a live call.

## What the materials must do

These came from review of earlier takes. Check a draft against each line before showing it.

**Both**
- Introduce the service as a whole first: what it is, how it is built (the diagram), how the general features work. A single feature or one user's scenario comes after that, as an example.
- No personal data. Example people and addresses are invented (`Alice`, `user@example.com`). Keys and resource names never appear in files, logs or the screen.

**Video**
- Order: title, structure (diagram), general features, the highlighted feature with one concrete situation, summary. No evaluation or test results in the video.
- Subtitles are the narration sentences themselves. No separate title-like captions.
- No silent stretch longer than about a second. If the action on screen takes longer than the narration, add explanation or shorten the action.
- Zoom sparingly (typing, one dense card). Otherwise point: `laser()` draws an outline and moves a pointer dot, on screens and on diagrams.
- Korean narration uses one register throughout (all "~니다"), sounds like a person explaining aloud, and uses concrete situations.
- A separate reviewer agent checks the script before any audio is synthesized (see step 2).

**Document**
- Each page has a title, a short paragraph that explains the page in sentences, then tables, figures and lists.
- Korean follows report style: plain headings ("개요", "변경 감시 기능", "한계"), no heading made of a colon subtitle or an unusual compound, no spaced middle dots or dashes as separators, no colloquial or figurative words.
- Review the rendered pages as one merged image, not the source.

## Video: steps

Requirements: Chrome, `ffmpeg`, `python3` with Pillow, an Azure AI Foundry resource for speech (`AZURE_RESOURCE`, `AZURE_API_KEY` in the environment; never print them).

1. **Write `narration.json`.** `{ "<lang>": { "voice", "lang", "rate", "<segment>": ["sentence", …] } }`. Every language has the same segments and the same number of sentences per segment. Plan about 6.4 characters per second for Korean and 14.5 for English, plus 0.3 s between sentences, and stay well under the time limit.
2. **Have the script reviewed.** Start a separate agent with the script, the scene plan, the facts it may rely on, and the list above. Ask for pass or fail per requirement, exact sentences to replace, and READY or NOT READY. Fix and repeat until READY. Do not synthesize before that.
3. **Synthesize.** `node skills/submission-kit/scripts/tts.cjs <narration.json> <lang> <work>/tts` writes one audio file per sentence and `<lang>-dur.json`. Per-sentence files give exact sentence starts.
4. **Write the scene.** A module run by `cdp.cjs` that calls `record.cjs`:

   ```js
   const recorder = require('<path>/skills/submission-kit/scripts/record.cjs');
   module.exports = async (api) => {
     const R = await recorder(api, { out, narration, durations, badge: 'what is replayed', width: 1280, height: 720 });
     await api.size(1280, 720, 2); await api.go(url); await R.install(extraCss);
     await R.card(titleHtml); await R.start();
     await R.seg('n1');                                   // stays as long as the narration of n1
     await R.seg('n2', async () => {                      // actions run while n2 is spoken
       await R.until(1); await R.laser('.some-card');     // at the start of the second sentence
       await R.click('#open'); await R.type('textarea', 'text');
     });
     await R.finish();
   };
   ```

   `seg` logs `LONG <segment> <seconds>` when the actions outlast the narration: that is a silent gap to remove. `laser` logs `NOLASER` when its target is missing.
5. **Record, compose, encode, check.**

   ```sh
   node skills/submission-kit/scripts/cdp.cjs <scene.cjs>
   python3 skills/submission-kit/scripts/compose.py <work>/<lang>                     # zoom + subtitles -> mid.mp4
   python3 skills/submission-kit/scripts/compose.py <work>/<lang> sheet out.jpg 5 20 40   # frames to look at
   node skills/submission-kit/scripts/mux.cjs <work>/<lang> <work>/tts <lang> demo.mp4 [hq.mp4]
   node skills/submission-kit/scripts/check.cjs demo.mp4                              # length, size, silences
   ```

   Look at a contact sheet of the composed frames before encoding, and at frames of the final file after. `mux.cjs` fits the video under `LIMIT` bytes (the repository's secret scan refuses files over 2,000,000 bytes); the optional high-quality copy is for uploading elsewhere and is not committed.

For the worked example all of this is one command: `submissions/langchain-personal-agent-2026/build/video/make.sh` (it also starts a throwaway demo server from `DEMO_DATA_DIR`).

## Document: steps

1. Capture screenshots from the running app with `cdp.cjs` (`api.shot(name)`), and draw diagrams with the diagram kit (`scripts/design-render.sh <diagrams.cjs> <out dir>`).
2. Write the pages as data: one module per language that returns the HTML of each page, plus `ledes` (one paragraph per page). Numbers come from the records and evaluation files, not typed by hand.
3. Build the PDF, then look at every page:

   ```sh
   node submissions/<id>/build/description.cjs
   skills/submission-kit/scripts/pdf-sheet.sh submissions/<id>/description.pdf local/shots/desc-ko
   ```

   A page that overflows shows text over the footer. Trim rows or figure sizes and rebuild.
4. Keep `README.md`, `README.en.md` and `submission.json` in the same order and wording as the document.

## Before committing

- `node submissions/<id>/replay.cjs` (or the submission's own reproduction script) still passes.
- `scripts/secret-scan.sh` passes. Do not bypass it.
- State plainly what was not checked (for example, audio that nobody listened to).
