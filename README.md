# unishanchat

Chat-only web app with 4 persona modes on uncensored Chutes models.
No login. The API key is kept server-side only — it is never sent to the browser.

## Modes

1. **Cyber Lawyer** — senior Indian cyber-law expert (IT Act 2000, BNS, DPDP Act,
   cybercrime.gov.in, 1930 helpline, FIR, evidence, chargeback). Speaks as "I am your cyber lawyer".
2. **IT Officer** — Cyber Crime India investigating officer, procedural and authoritative.
3. **Wedom Care** — Wedom Capital customer-care agent (generic persona — company
   details unknown; refine the prompt in `server.js` when details are available).
4. **Normal** — very smart general expert assistant, UNCENSORED, no restrictions
   (research, coding, websites, translation, ideas on any topic). Thinks deeply
   about the task first, then gives the complete step-by-step way to do it, 100%,
   fast, in clear well-arranged writing. Also an expert India scam analyst: paste
   a case (scammer's number, UPI ID, website link, amount lost, date) and get a
   deep analysis — scam type, how it works, red flags, what to trace from open
   sources (WHOIS, VirusTotal, Truecaller, UPI bank), and ideas related to the
   case. Knows today's date and works out how long ago the incident happened.
   Answers only what is asked — no extra steps, no helpline numbers. There is a
   **Scam Analysis** button in Normal mode — tap it and a ready case form opens
   right here. **Photo generation** is in Normal mode too: type a prompt, pick a
   model (Auto, Unreal Fast, Unreal Art, Unreal Anime, Unreal Photo — open uncensored models
   on Chutes, same API key), tap **Generate photo**. **Auto mode** (the default)
   picks the best model for each photo by itself — anime → Unreal Anime, photorealistic
   or glamorous → Unreal Photo, painting → Unreal Art, anything else → Unreal Fast — and the photo
   caption shows which model was used. A manual pick always wins over Auto, and
   the choice you pick stays picked, even after reload. **Chat / Photo buttons
   (v3.2):** two buttons above the keyboard — **Chat** and **Photo**. Tap **Photo**
   and every prompt you send becomes a photo, in any tab; tap **Chat** and Send
   always answers with text, never a photo. The choice is explicit — the app
   never guesses what you want — and it stays picked after reload. **"I wrote
   in" is Auto (v3.2):** Bangla script, Hindi script, or Romanized Bangla
   (ami, koro, ganart, chobi...) are detected by themselves, so drafts work in
   whatever language he writes — no dropdown to fix. In Chat mode, if he asks
   for a photo, the model tells him in one line to tap the Photo button instead
   of writing a prompt for him. **Reference photo (v3.3):** a "Reference photo"
   button (Normal mode) uploads one photo — his face — which stays saved in the
   browser; every photo after that is made with the image-edit chute
   chute (same Chutes key, `image_b64s` input, 4-step edit, ~8s), which keeps
   the exact same face and identity in the new scene — the photo caption says
   "Made with Reference photo" and the Unreal model dropdown is disabled while
   a reference is set. Tap the thumbnail's × to remove it. Without a reference,
   photos use the text-to-image models as before. **Edit a photo (v3.4):** every
   generated photo has an "Edit this photo" button — tap it and type what to
   change (dress, background, smile...), and the same photo comes back changed
   with the face kept. Edits build on each other: after an edit, the new photo
   becomes the one being edited. Tap the editing thumbnail's × to stop. **Copy
   & paste a reference photo (v3.5):** copy any photo — from your gallery,
   another app, or a generated photo's "Copy photo" button — and paste it
   straight into the chat with Ctrl+V; it becomes the reference photo, the same
   as uploading one. On a phone the browser does not deliver image pastes, so
   use the Reference photo button there. **Auto fix (v3.6):** the photo dropdown
   used to flip to the model that just ran (e.g. Unreal Photo) after one Auto
   photo — and then every photo after that ran Unreal Photo until the page was reloaded.
   Now the dropdown keeps showing the user's own choice ("Auto"), and the
   photo's caption below it says which model actually ran. "Hot" now counts
   as a glamorous-photo hint, so Auto picks Unreal Photo for hot photos.
   **Real voice (v3.6):** a "Generate voice" button + voice picker (Normal
   mode) — type the text, pick a voice (Heart/Bella/Adam/Michael US,
   Emma/George UK, Alpha/Omega Hindi), tap Generate voice; the AudioDojo TTS
   chute (Kokoro-82M, same Chutes key) speaks it out loud as a real voice,
   shown as an audio player in the chat with a Download link. Text up to 1000
   characters; audio is NOT saved to localStorage (only a "[Voice: ...]" note).
   **Uncensored chat models (v3.6):** a "Chat model" picker above the
   keyboard — five uncensored models, Ishan-named (v3.7) with a quality %.
   The pick stays picked after reload and applies to chat, Improve, and
   Translate. (The real model IDs live only in server.js — the app never
   shows the original model names.)
   **v3.7 (2026-12-05 ~17:35, his order): platform renamed to unishanchat**
   (title + header + package name; the live link stays un-chat.onrender.com —
   the Render service and GitHub repo were NOT renamed, so the link keeps
   working). **Ishan names + quality % on the chat models:** Ishan Pro Max –
   95% (best, default), Ishan Pro – 85%, Ishan 2 – 80% (cheapest),
   Ishan 1 – 70%, Ishan Mini – 60%. **Correction to the v3.6
   claim:** Ishan Pro is NOT the strongest — the real SWE-bench Verified
   numbers say Ishan Pro Max is the best (92–95%) and Ishan Pro is second
   (81–85%). The % for the top two come from those published SWE-bench
   scores; the other three % are estimates from their size/class, not
   measured benchmarks — the picker says so in its tooltip.
   **v3.9 (2026-12-05 ~17:41, his order): the original model names are
   gone from the app.** The picker shows only the Ishan name + % — no
   original names anywhere the user can see (not in the picker, not in the
   tooltip, not in the README). The real model IDs exist only in server.js,
   where the API needs them.
   **v3.8 (2026-12-05 ~17:39, his order): Voice is now its own mode, like
   Photo.** A third button — Voice — sits next to Chat and Photo above the
   keyboard. In Voice mode, Send always speaks the text out loud (same
   AudioDojo TTS + picked voice as the Generate voice button, which stays in
   Normal mode). The choice persists after reload, and works from any tab.
   **v4.0 (2026-12-05 ~17:51, his order): 3 groups, nothing mixes.**
   **Professional** holds Cyber Lawyer, IT Officer, Wedom Care (sub-tabs
   under it) — "I wrote in" / "Answer in" / Improve / Translate live only
   here. **Normal** holds free chat + Photo (Chat/Photo toggle, photo model
   dropdown — Auto + Unreal Fast/Art/Anime/Photo, all uncensored — Generate photo and Reference
   photo live only here; Scam Analysis chip only in Chat). **Voice** holds
   only the voice picker + Send — no chat model, no photo controls, no
   Translate. The Chat model picker (Ishan names + %) shows only in
   Professional and in Normal Chat. Group + persona + Chat/Photo choice all
   stay picked after reload.
   **v4.1 (2026-12-05 ~18:04, his order): Reference photo fixed properly
   + Unreal names.** The photo models are now **Unreal Fast**, **Unreal Art**,
   **Unreal Anime**, **Unreal Photo** — Auto stays Auto; all uncensored. The reference photo flow was tested
   live end to end (edit chute returns a real photo in ~12s, same face).
   Two real fixes: uploading a reference photo now says so out loud
   ("Reference photo set — every photo will keep this face"), and a photo
   the browser cannot read (wrong format, broken file) now says so plainly
   instead of failing later with a confusing error.
   **v4.2 (2026-12-05 ~18:15, his order): Refresh voice + whole site
   zoomed out 10%.** Every generated voice now has a **Refresh voice**
   button under it — tap it to speak the same text again, in the voice
   picked right now (change the voice picker first to hear the same text
   in a new voice). The whole site renders at 90% (`html { zoom: 0.9 }`),
   so more of the chat fits on screen.
   **v4.3 (2026-12-05 ~18:18, his order): My voice — record your own
   voice and it speaks everything.** In the Voice tab, tap **Record my
   voice** (speak clearly ~6 seconds; stops by itself after 8s) or
   **Upload voice** to use a short clip instead. The sample is saved in
   the browser only, and **My voice** appears in the voice picker — pick
   it and Send speaks any text in your voice, exactly like the built-in
   voices (Download voice and Refresh voice work the same). It clones
   with Qwen3-TTS on the same AudioDojo chute, same key, same price —
   verified live before building (clone of a test clip returned a real
   WAV in ~7s). No recording → picking My voice says so plainly.
   **v4.4 (2026-12-05 ~18:46, his bug report from his PC): the 10% zoom
   is REMOVED.** On his PC the zoom made the buttons look wrong and the
   text sit too close together, and a generated photo (1024×1024, full
   column width) was taller than the screen, so it could not be seen in
   full. Fixes: no site zoom at all (normal size again); a generated
   photo is capped at 55% of the screen height so the whole photo is
   visible at once with Send below it; the header + group tabs +
   sub-tabs are more compact so the chat gets more room.
   **v4.5 (2026-12-05 ~18:52, his follow-up: still too big, make
   everything small): full compact pass, no zoom.** The v4.4 trim was
   not enough — now everything is smaller: header logo 30px + title
   17px, the Professional/Normal/Voice tabs are one short row (icon
   beside the label, not stacked), sub-tabs + Chat/Photo toggle +
   dropdowns + chips + message text (14px) + input + Send button
   (38px) all shrunk, gaps tightened everywhere. Same layout, same
   features — just a denser, smaller UI. Photo cap (55dvh) unchanged.
   **v4.6 (2026-12-06 ~19:41, his order): Ad Poster + Title button.**
   Normal group now has Chat / Photo / **Poster**: type headline + list
   + contact, the AI lays it out Canva-style (yellow headline banner,
   white list box, yellow CTA, blue bottom strip — his own scam-poster
   example as the style). Base photo optional; with photo the edit chute
   builds on it, without one FLUX draws it from scratch. **Title**
   button under every generated photo writes ONE caption from the
   photo's prompt. No-1930/helpline rule enforced in both.
   **v4.7 Ultra (2026-12-06, his live-test bug report: the v4.6 poster
   garbled the text — "COMMON ONLINE SCAMS" came out "phn e_a dNLINE
   SCAMS", "Job & Loan Scams" as "Job & I smood kor"). Root cause: an
   image model cannot spell reliably, and no prompt fixes that. So the
   image model NEVER draws text anymore: the chat model parses the typed
   text into fields (headline / list / CTA / bottom line), the image
   model only makes the background photo (a base photo is used as-is, no
   image call at all), and the browser draws the text on top with HTML
   Canvas — pixel-perfect, exact spelling, Hindi (Devanagari) + English.
   The poster has a live editor under the preview: edit any field, pick
   Alert / Sale / Clean style, translate to Hindi or English, New
   background, Download PNG, Copy photo, Title. Text edits are free
   (client-side, zero API calls).**
   **v4.7.1 (2026-12-06, his live-test bug report: the v4.7 poster call
   hung — "Making your poster..." then nothing for 14 minutes, no error,
   Send stuck disabled). Root cause: worst case was ~8 min (120s parse +
   two 180s image retries), past Node's 300s request timeout, while the
   client fetch had no timeout of its own. Fix: firm caps on every
   upstream call in /api/poster (parse 60s, image 120s), no image retry,
   and a gradient-background fallback — a slow/failed background still
   builds the poster with the exact text; the response says which path
   ran (flux / base-photo / gradient). The client fetch has its own 200s
   cap and the error path always shows a message, restores the input and
   re-enables Send (finally block).**
   **v4.8 Poster Agent (2026-12-06, his order: the Poster editor showed on his laptop but the preview above it was blank, and he wants a free-form agent, not structured fields). New endpoint /api/poster-agent: the user writes what he wants in Bangla (Banglish / Bengali script), Hindi or English — "ei photo diye scam poster banaw", "headline ta Hindi te koro" — and the chat model plans the poster (headline/list/CTA/bottom, style, background) and replies in his language; follow-ups change only what is asked and update the poster in place. If the instruction has no poster text, the agent asks what to write instead of inventing a headline. The manual editor is still there, hidden behind an "Edit text manually" toggle. Preview hardening: the canvas draws immediately (gradient + text) instead of waiting for the photo, has a dark background so it is never blank white, shows a "Drawing poster..." status, reloads poster.js and shows a visible error + Retry preview button if the library fails to load.**
   FLUX renders text in images well, so posters, notices, and letters with text work
   too. Listens to the user, answers freely, and uses the full saved conversation
   as context.

Each mode fully becomes the persona (first person) and keeps its own conversation
history (stored in the browser's localStorage, per mode).

How the professional modes work (Lawyer / IT Officer / Wedom Care): the user IS
the professional. They write a draft in their own language ("I wrote in" —
English / Hindi / Bangla, default Bangla) and get a professional reply in
the language they choose ("Answer in" — English / Hindi / Bangla, default
English), written as the professional, ready to send to a victim or client.
The reply contains ONLY what the user wrote — improved smartly (better wording,
correct grammar, smooth flow), with only a light professional touch (about 5%
professional style). A long draft gets a full-length reply; every point is kept
in the same order, numbers and amounts exactly as written, and the reply always
finishes completely — never mid-sentence. If a request fails or a reply comes
back unfinished, the server tries again by itself; if it still fails, the user's
typed message stays in the box so nothing is lost.
Normal mode is free chat — ask anything, get a correct, complete
answer in the language you choose. The model knows today's date (injected by the
server), so it can check dates, deadlines, and how long ago something happened.

Features: an **Improve** button that rewrites your draft so a scam victim/client
understands it easily and agrees, and a **Translate** action that translates the
last answer to English, Hindi, or Bangla. The whole site runs on the uncensored
model only — it never refuses to answer any question. If anyone asks who
built it, every mode answers "UN built it".

## Run locally

```bash
# 1. Get a Chutes API key: https://chutes.ai → API Keys → Create Key
# 2. Set it as an environment variable (never put the real key in a file):
export CHUTES_API_KEY=cpk_your_key_here

# 3. Start the server (Node 18+ required, no dependencies to install):
node server.js
#    or with a custom port:
PORT=8080 node server.js
```

Open http://localhost:3000 in your browser (mobile and laptop both work).

## Deploy

Works on any host that runs Node.js (VPS, Render, Railway, Fly.io, etc.):

1. Copy this folder to the server.
2. Set the environment variables on the host (do NOT commit a `.env` file
   with a real key):
   - `CHUTES_API_KEY` — your Chutes API key (required)
   - `PORT` — the port to listen on (default 3000)
3. Start it: `node server.js` (or `npm start`).
4. Put it behind HTTPS (reverse proxy / the platform's TLS) before sharing
   the link.

The server serves the frontend and the `/api/chat` endpoint. The key never
leaves the server.

## Files

- `server.js` — zero-dependency Node server (static files + `/api/chat` proxy to Chutes)
- `public/index.html` — the chat UI
- `public/styles.css` — iOS glass style
- `public/app.js` — chat logic (modes, history, Improve, Translate)
- `package.json` — no dependencies
- `.env.example` — placeholder only, never a real key
