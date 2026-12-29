# heylead-previews

Static client demos served at **https://previews.heylead.com** via GitHub Pages.
One folder per client. No WordPress - these are pre-sign-off previews; production
builds move to WordPress after the client approves.

| Path | Client |
|---|---|
| `/union/` | Union Locksmiths (Singapore) |
| `/arc/` | ARC Home Management Services (Michael Sweet) |
| `/1800/` | 1800 CLEANER site redesign |
| `/speakscore/` | Internal lab - SpeakScore, English speaking duel app, fully client-side. Mic-pass race on one phone or between two phones over WebRTC (vendored PeerJS + free PeerJS-cloud signaling). Transcription: Web Speech API live, with free on-device Whisper fallback (transformers.js from jsDelivr - vendoring it trips GitHub push protection on a false-positive key pattern; whisper-tiny.en from HF hub, ~40 MB cached after first use) |
| `/fitness/` | Personal - Match Fit, Martin's fat loss + muscle plan built around tennis 2x/week. 12-week 3-phase strength (gym or home), guided yoga and stretch flows, food targets from the Apple Watch daily total, protein and quick food log, weight trend and weekly check-in. Data lives only in the phone's localStorage (backup export in Settings); no personal numbers in the repo. |
| `/straykids/` | Personal - Stray Kids Binder, photocard binder app (old `/staybinder/` redirects here). Upload photocards into a 3x3 binder, tag by member and era, favorites. Three mini-games (Memory Match, Star Catch, Word Scramble), 10 levels each; each new level won unlocks a card from the owner-stocked mystery pile, or an original bonus art card when the pile is empty. No photos in the repo; cards live only in the phone (IndexedDB), backup export in Me. |
| `/svatba/` | Personal - wedding invitation for Мартин и Йоана (Bulgarian, single-file, front-end only RSVP for now) |
| `/vistarates/` | Vistarates - US personal finance comparison staging build (Astro static). Source: private `heylead-martin/vistarates`. Production target: vistarates.com |
| `/biasdrop/` | BiasDrop - K-pop superfan hub concept (idols, merch drops, photocards, light sticks, toys/gadgets, bias quiz). Neon dark entertainment demo for review. |
| `/imoti-bg/` | Имоти BG - Bulgarian real-estate market intelligence (cities, quarters, rates charts). Source: `~/imoti-bg`. Domain TBD. |
| `/avto-bg/` | Avto BG - Bulgarian used-car value check (offer-sample market range, age and km estimate, fair / high / low read). Source: `~/avto-bg`. Brand and domain TBD. |
| `/applylab/` | ApplyLab - personal remote-job co-pilot (semi-auto apply, AI tailor). API: `~/applylab-api` Cloudflare Worker. |
| `/karlaglow/` | KarlaGlow - product page + checkout testing Econt without the WooCommerce plugin. Uses delivery.econt.com customer_info form (shop pairing id) and live offices API. Preview orders stay in the browser until a backend write is added. |
| `/oculogica/` | Oculogica landing-page drafts (oculogica.com copy). Book-a-demo LP: `/oculogica/#/book`. Request-a-demo v2 (review, does not submit): `/oculogica/#/request-a-demo-v2`. Source: private `heylead-martin/oculogica-heylead-lp`. |
| `/snap/` | SNAP concussion landing-page drafts. Password is back on after Rosina approved `/lp` on 24 Oct 2026. Source: private `heylead-martin/snap-heylead-lp`. |
| `/snap-v2/` | SNAP mobile form review. Book-a-demo LP: `/snap-v2/lp/`. Same form on the tighter page: `/snap-v2/lp-v2/`. Not the live snapconcussion.com site. |
| `/bandwidth/` | Internal lab - connection bandwidth meter. Full test uses the official `@cloudflare/speedtest` engine (same ramp as speed.cloudflare.com). Live monitor is a 15 second sample of download, upload, and ping, then stops. Cannot list other LAN devices from the browser; see `~/wifiwatch` for local device discovery. |
| `/spend/` | Internal lab - Grok / Claude / Codex remaining-vs-used % (same bars as each product's Settings > Usage) plus GitHub Actions minutes. Snapshot from `python3 ~/.grok/scripts/collect-spend.py`. |
| `/places/` | Internal lab - Google Maps listings + 5 review samples via Places API (New). Worker: `~/heylead-places-api`. |
| `/tickerlab/` | Internal lab - AI CIO morning note. Grok reads live tape, web, and X, then says what to own (paper book). API: `~/applylab-api` `GET /desk/brief`. Not advice. |
| `/lp-sg/` | HeyLead's own Singapore paid-lander **hub** (the folder index). Public `heylead.com/lp-sg/` 302s here. Individual landers (`/lp-sg/leads/` and the other slugs) stay public on heylead.com. Refresh the hub with `node scripts/sync-lp-sg.mjs /path/to/heylead/static-build/site/dist/lp-sg`. Source: `heylead-theme` `static-build/site/src/pages/lp-sg/`. |
| `/roster/` | Retired 18 Oct 2026: moved to HomezyPro (https://homezypro.com, private repo `heylead-martin/homezypro`). Only static redirect stubs remain (`noindex`, canonical, meta refresh and `location.replace`), one per old page, each pointing at the same path on homezypro.com without `/roster` (account pages go to the home page; withdrawn listings go to their hub). |
| `/radecenter/` | Rade Center (radecenter.com) - static redesign preview for Радостин "Радо" Русев, Sofia. Bulgarian, euro prices, content from the live WordPress site. **Public**: no auth.js gate, and a path-scoped Cloudflare Access Bypass app covers `previews.heylead.com/radecenter`. 24 pages, one per live-site page. Source: `radecenter/_tools/` (`python3 _tools/_build.py`, then `_tools/check.py`). |
| `/professional-marketing-audit/` | HeyLead paid marketing audit sales page draft + `/thank-you/` intake. Stripe Payment Links set in `config.js`. Source: `/workspace/heylead-audit-page`. Target: heylead.com/professional-marketing-audit/. |

## Adding a new client preview

1. Create a folder at the repo root (short, lowercase: `acme/`).
2. Drop in a self-contained static build: `index.html` + relative or
   `/acme/`-absolute asset paths. No server-side anything - GitHub Pages is
   static only (no PHP, no .htaccess, no custom headers).
3. Every HTML page must carry
   `<meta name="robots" content="noindex, nofollow, noarchive">` -
   Pages cannot send X-Robots-Tag headers, so the meta tag is the only noindex.
   Opening a preview without the password does not change this. Preview URLs stay noindex.
4. Add a card to the root `index.html` list.
5. Commit + push to `main` - Pages deploys automatically (~1 min).

## Notes

- Repo is **public** (GitHub free plan requires it for Pages). Never commit
  internal client notes, credentials, or anything not meant to be world-readable.
- DNS: `previews` CNAME -> `heylead-martin.github.io` (Cloudflare, DNS-only/grey
  cloud so GitHub can provision the TLS certificate).
- The Union build is generated from `~/Downloads/unionlocksmiths-recovery/`
  (`meta/make_staging.py /union`); ARC/1800 originated in the `heylead-theme`
  repo (`site-design/`, `clients/site-redesign/`).


## Login: Cloudflare Access only

previews.heylead.com sits behind Cloudflare Access (app "HeyLead Previews",
allowed emails are managed in Zero Trust). There is no app-level email/password
login any more. `/radecenter` is a deliberate public bypass app.

`auth.js` + `auth-config.js` only do per-person page scoping: the verified email
comes from `/cdn-cgi/access/get-identity`, and `@oculogica.com` people see only
`/oculogica/`, `/snap/` and `/snap-v2/`. This is cosmetic (static site, public
repo); real access control is Access. To give someone a scoped view, add them
in Access and add a rule in `auth-config.js`. `login.html` just redirects to `/`,
`logout.html` goes to `/cdn-cgi/access/logout`. (The files stay because the
Pages artifact check and the lp-sg snippet reference them.)

SNAP / Oculogica Calendly PAT is `CALENDLY_PAT` on the `snap-calendly` Worker
(https://snap-calendly.martin-656.workers.dev), plus GitHub secrets on this
repo and `heylead-martin/snap-heylead-lp`. Local copy:
`~/.config/heylead/oculogica-calendly.env`. Never commit it. Never ship it in
the static Pages bundle (`VITE_` would leak it).

### Reset password from terminal (no "forgot password" email needed)

```bash
node scripts/set-password.js 'YourNewPassword'
git add auth-config.js
git commit -m "chore: rotate previews password"
git push
```

Plain password is written only to `.password-local.txt` (gitignored).

### Real lock (recommended for secrets)

Use **Cloudflare Access** (Zero Trust) on `previews.heylead.com` with
one-time email PIN to `martin@heylead.com`. That is real auth at the edge.
Static "forgot password" is unnecessary if you reset from the terminal / GitHub.
