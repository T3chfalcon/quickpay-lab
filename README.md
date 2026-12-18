# QuickPay Support Portal: Firebase + Gemini vulnerable lab

Lab for the session "Breaking and Fixing a Firebase & Gemini App Live".

A small support portal for a fake Nigerian payments app. It has a login page, a dashboard and an AI chat, and five bugs that chain together:

| # | Bug | Broken in | Fixed in |
|---|-----|-----------|----------|
| 1 | Open Firestore rules + app reads whole collections | `vulnerable/firestore.rules`, `vulnerable/public/app.js` | `fixed/firestore.rules`, `fixed/public/app.js` |
| 2 | Gemini key hardcoded in frontend JS | `vulnerable/public/config.js` | Firebase AI Logic + App Check in `fixed/public/app.js` |
| 3 | Stored XSS: ticket bodies rendered with `innerHTML` | `vulnerable/public/ui.js` | `fixed/public/ui.js` (`textContent`) |
| 4 | Secrets in a world-readable Firestore collection | `seed/seed.mjs` (`app_config`) + open rules | default-deny in `fixed/firestore.rules` |
| 5 | Self-service admin: UI trusts a client-writable `role` field | `vulnerable/public/{app,ui}.js` + open rules | `users` write denied, own-record-only reads |

Bugs 1, 4 and 5 all stem from one root cause: open Firestore rules. Bug 3 (stored XSS) rides on untrusted ticket content, and Bug 5's staff panel is where that XSS detonates when staff open the queue.

Attendees only need a browser or `curl` to follow along. No GCP account, no card.

## Folder layout

```
vulnerable/         Firebase Hosting + Firestore rules, broken build
fixed/              same app, locked down
seed/seed.mjs       creates fake users, tickets (incl. the stored-XSS ticket), and the world-readable secrets
attacks/            01-03 and 06-08 exploit scripts, 05 verifies the fix (needs curl + jq)
optional-storage/   public bucket variant, only if your project is on Blaze
STAGE-RUNBOOK.md    what to type and say, in order
ATTENDEES.md        one page for the room (put it behind a QR code)
CHECKLIST.md        the take-home checklist from the abstract
```

## What changed from the original plan (read this first)

A few things in the first draft of the plan no longer hold in late 2026:

1. **Storage needs Blaze now.** Cloud Storage for Firebase stopped working on Spark. New default buckets have needed Blaze since 30 Oct 2024, and from 3 Feb 2026 any bucket on a Spark project returns 402/403. A public-bucket variant lives in `optional-storage/` for Blaze projects; this talk does not use it.
2. **App Check is no longer optional for AI Logic.** Since early July 2026 the console's guided setup turns App Check enforcement on for AI Logic automatically, and from 2 Nov 2026 AI Logic requires it. Good for the story: the fix is now Google's default.
3. **AI Studio keys changed.** New keys from AI Studio are "auth keys", restricted to the Gemini API by default. The Gemini API stopped accepting unrestricted standard keys on 19 June 2026 and was due to drop standard keys entirely in September 2026. Auth keys also come with leaked-key enforcement, so **Google may block your bait key once it sits in public JS.** That is a great talking point, but it can kill the demo. Create the key on the day and keep two spares.
4. **The plan's rule fix was half a fix.** `request.auth.uid == userId` on read AND write stops the dump but still lets a user set their own balance. `fixed/firestore.rules` makes `users` read-only from clients and validates ticket shape.
5. **A room of ~300 needs a different shape.** The Gemini free tier cannot serve 300 people, and an open database is shared state 300 people can wipe. So the room only does the read-only steps (dump `users`, dump the secrets, read the key); the writes and the key-spend stay on stage; and reset is one command (`RESET=1 node seed/seed.mjs`). See STAGE-RUNBOOK.md, "Running this for a room", for the Spark budget math and fallbacks.

## Setup (about 45 minutes the first time)

You need Node 22+, `npm i -g firebase-tools`, and `jq`.

### 1. Firebase project (Spark)

1. Firebase Console > Create a project, e.g. `quickpay-vuln-lab`. Analytics off. Stay on Spark.
2. Build > Authentication > Get started > Sign-in method > enable **Email/Password**.
3. Build > Firestore Database > Create database. Pick a location. Mode does not matter, we deploy our own rules.
4. Project settings > Your apps > Web `</>` > register `quickpay-web`. Copy `apiKey`, `authDomain`, `projectId`, `appId` into **both** `vulnerable/public/config.js` and `fixed/public/config.js`.

### 2. Bait Gemini key (Bug 2)

1. In Google AI Studio, create a key **in a separate throwaway Google Cloud project**, not your Firebase project. Free-tier quota is per project. If the room burns the stolen key's quota, you do not want it to take down the AI Logic chat you show in the fix.
2. Do not attach billing to that project. Free tier only means the worst case is "quota exceeded", not a bill.
3. Paste it into `vulnerable/public/config.js` as `GEMINI_API_KEY`. Set `GEMINI_MODEL` to a model your key can use.
4. Test it: `curl -s "https://generativelanguage.googleapis.com/v1beta/models/MODEL:generateContent" -H "x-goog-api-key: KEY" -H 'Content-Type: application/json' -d '{"contents":[{"parts":[{"text":"hi"}]}]}'`

### 3. Deploy the vulnerable build and seed it

```bash
cd vulnerable
cp .firebaserc.example .firebaserc     # put your project id in it
firebase login
firebase deploy                        # hosting + open rules

cd ..
FIREBASE_API_KEY=AIza... FIREBASE_PROJECT_ID=quickpay-vuln-lab node seed/seed.mjs
```

Open `https://<project>.web.app` (a marketing homepage) and click **Sign in**, or go straight to `https://<project>.web.app/portal.html`. Sign in as `guest@quickpay.test` with the seed password (default `DevFest-Lab-2026`). The app's `config.js`, `app.js` and `ui.js` stay at the site root, so the attack scripts are unchanged.

### 4. Prepare the fix (do this before the day, deploy it live)

**AI Logic + App Check (Fix 2)**

1. Firebase Console > AI Logic > Get started > choose **Gemini Developer API** (works on Spark). Let the guided setup enforce App Check.
2. Create a reCAPTCHA v3 key at https://www.google.com/recaptcha/admin with domains `<project>.web.app`, `<project>.firebaseapp.com`, `localhost`.
3. Console > Security > App Check > Apps > register the web app with **reCAPTCHA v3** and paste the secret key.
4. Put the site key in `fixed/public/config.js` as `RECAPTCHA_V3_SITE_KEY`.
5. Testing on localhost: the fixed app turns on the debug provider. Copy the debug token from the browser console into App Check > Manage debug tokens.
6. Check Security > App Check > APIs: **Firebase AI Logic** should say Enforced.

Optional: enforce App Check on Cloud Firestore too.

### 5. Dry run

```bash
cd attacks && cp lab.env.example lab.env   # fill it in
./01-dump-firestore.sh && ./06-dump-secrets.sh && ./03-steal-gemini-key.sh
./07-escalate-admin.sh && ./08-xss-ticket.sh   # then refresh the portal to see the panel and the XSS
```

Then deploy `fixed/`, run `./05-verify-fixed.sh`, and reset for the day:

```bash
cd vulnerable && firebase deploy             # back to broken
cd .. && node seed/seed.mjs                  # restore balances (reads attacks/lab.env if env vars unset)
```

For a full clean reset (delete every `users/` and `tickets/` doc first, e.g. the room injected junk), run `RESET=1 node seed/seed.mjs`.

## Two live sites (optional): vulnerable and fixed at once

The fixed build has a Firebase Hosting deploy target, so it can be live at its own URL alongside the vulnerable one in the same project:

- Vulnerable: `https://<project>.web.app` (from `vulnerable/`, the default site)
- Fixed: `https://<your-fixed-site>.web.app` (from `fixed/`, the `fixed` target)

One-time setup, run inside `fixed/`:

```bash
firebase hosting:sites:create <your-fixed-site>
firebase target:apply hosting fixed <your-fixed-site>   # writes .firebaserc (gitignored)
```

Then deploy just the fixed frontend to it:

```bash
firebase deploy --only hosting:fixed
```

`fixed/firebase.json` references the target by name (`"target": "fixed"`). To deploy the fixed build as a plain single site instead, remove that line or apply your own target first.

**Caveat: Firestore Security Rules are per project, not per site**, so both sites share one rule set. The fixed site only blocks the data-layer attacks once you deploy the fixed rules (`firebase deploy --only firestore:rules` from `fixed/`), which also locks the vulnerable site. That matches the talk: break on the vulnerable site with open rules, then at the fix moment deploy the fixed rules once. The fixed chat also needs the App Check / reCAPTCHA setup.

## After the session

The vulnerable build is a public, writable database with your name on the URL. Deploy `fixed/`, delete the bait key in AI Studio, and delete the project when you are done.

## Notes

- All names, emails, phone numbers and account numbers in the seed are fake.
- Firebase JS SDK is pinned to 13.4.0 from gstatic. Bump the import URLs if you need a newer one.
- The Firebase web `apiKey` in `config.js` is meant to be public. It identifies the project. The Gemini key is not; that is the whole point of Bug 2.
