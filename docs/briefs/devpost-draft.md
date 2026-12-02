# Escape the Crypt — Devpost draft

## Inspiration

We wanted the haunted room to help you study, not just dress up a quiz. A missed concept becomes a ghost that follows you into a later room. A correct answer lights a candle. The last thing you take out of the crypt is an Autopsy scroll with the passages you should revisit.

## What it does

Open the sample chest to play with the human heart, HTTPS or the printing press without uploading anything. Or bring your own notes as text or a text PDF and turn them into a crypt. You can challenge a question, use a hint, or skip a lock; none of those choices can trap you. Finished crypts can be reopened or exported from the desk.

## How we built it

Kiro specs and steering guided the runtime, evidence checks and accessibility requirements. The generation worker drafts questions, but the code verifies that quotations resolve to the notes and rejects unsupported questions. An event log drives progress, ghosts and the final recall. We also bundled the quote resolver and evidence checks as the Grounded Quiz Power so the same checks can be used in Kiro.

## Try it

Play at https://escape-the-crypt.pages.dev in a desktop browser. Start with **The human heart**, then try a wrong answer to see what the crypt remembers.
