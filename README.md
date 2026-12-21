# 7L Studio

Photography and films by Jackson Harris III. Independent portfolio for music, people, and places.

Contributors and coding agents: read [AGENTS.md](AGENTS.md) and the
[development/review workflow](docs/development-workflow.md). Greptile review
settings and context are versioned in `.greptile/`.

## Development

Node.js 22.13+ and Python 3 are required for all checks.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:4173/ and keep the process running. The Node preview serves the portfolio endpoint as well as the site files.

## Checks and deployment

```sh
npm run check
npm test
npm run deploy:check
npm run deploy
```

Cloudflare Workers hosts the public HTML/CSS/JS and `/api/portfolio`. `build.mjs` copies exactly three approved assets into `dist/`; repository files and credentials are never deployed as static assets. `wrangler.jsonc` is the deployment configuration. GitHub Actions runs the checks on pushes and pull requests. Deployment requires a Cloudflare login; the checks do not.

The site retains `noindex,nofollow` during its initial public preview. It can be shared directly while the portfolio is refined.

## Hosting and domain ownership

- GitHub: `jackson-harris-iii/7l-studio`; production branch `main`.
- Cloudflare Worker: `7l-studio`, connected to that repository with Workers Builds.
- Build command: `npm run check && npm test && npm run build`.
- Deploy command: `npx wrangler deploy`. A push/merge to `main` publishes after
  these checks pass, so merging is a release action.
- Branch preview builds are currently disabled. The production fallback address is
  https://7l-studio.jackson-harris3.workers.dev.
- Production hostnames: `7lstudio.com` and `www.7lstudio.com`, recorded in
  `wrangler.jsonc` as Worker custom domains.
- Name.com retains the domain registration and renewal. Cloudflare handles DNS
  and HTTPS. Assigned nameservers: `gerald.ns.cloudflare.com` and
  `wanda.ns.cloudflare.com`.

The nameserver change was submitted October 2, 2026. DNS propagation and certificate
activation must be verified before treating the custom hostnames as live. Cloudflare Email Routing handles the public studio inquiry address.

## Media

`portfolio.json` holds an explicit selection of public SmugMug photographs and video clips. It includes Idyllwild Edited and Late Checkout Favorites photographs, plus the finished `fwb recap.MP4` film (`r9LGWxD`) from the public Idyllwild-1/Edited gallery. The film opens with a plane landing and runs approximately 48 seconds. Previous individual camera clips were removed. The Nora En Pure drone pullback and finished Bob Moses recap are hosted in the public 7L-Studio-Films gallery, exported from the user-selected Photos originals. The screen recording with player controls is not used. Nightshift and ADP material is excluded by source validation. No full-account crawling or mirroring occurs.

Video loads only on click and plays with its original soundtrack after the visitor presses Play. Other playing clips pause, and native controls let the visitor mute or adjust volume. Nothing plays automatically. Each film links to its source and full collection on SmugMug. The homepage features The Barn, Late Checkout, and FWB Fest, then offers family photography in Tahoe and the Sierra. The full photo gallery stays at `/#work` and existing collection links still work. Featured covers use the same public portfolio data as the rest of the site.

The inquiry section links to `hello@7lstudio.com`, a Cloudflare Email Routing address that forwards to the verified studio inbox. The email link opens a draft in the visitor’s mail app, and the address is also shown for visitors who use webmail. An inquiry requests a quote.

The Photography section includes the existing selections and the public SmugMug
galleries listed in `gallery.json`. The December 8, 2026 snapshot includes 1,008
photographs from 25 public Favorite/Favorites galleries and Portfolio → Music
Events. The public sitemap establishes the gallery scope, and gallery feeds
and paginated album results establish the photo membership. Private, unlisted,
excluded, and video entries are left out. The browser deduplicates the combined
view by SmugMug image ID and shows photos in batches. The collection browser
provides previews and search, and each selection has a shareable URL such as
`/?collection=portfolio%2Fnightlife#work`. The collection key comes from the
SmugMug path, so editing a display title keeps existing links usable. The
repository records display-size URLs, and SmugMug hosts the media.

Without an application key, the endpoint serves the dated gallery and curated
selection with `source: curated-preview`. Refresh the snapshot after changes to
gallery membership or visibility. Remove a gallery's entry if it becomes
private or unlisted. Setting an application key switches the original selections
to the live API reader. That reader does not serve the dated expanded gallery.
Live expanded album discovery still requires separate implementation and SmugMug
API validation.

To enable live API reads, set `SMUGMUG_API_KEY` as a Cloudflare Worker secret:

```sh
npx wrangler secret put SMUGMUG_API_KEY
```

For Node preview, use a local `.env` based on `.env.example`, then `node --env-file=.env server.mjs`. For Wrangler local development use `.dev.vars`. Both are ignored by Git. Never paste keys into HTML, client JavaScript, or committed configuration.

The reader validates allowed source paths and public visibility, chooses web derivatives, and caches results for up to five minutes. Upstream errors return 503; unavailable content is omitted rather than restored from old URLs.

## Repository and content

This repository contains the portfolio source code. Photographs, films, branding, and music remain the property of their respective owners; public repository visibility does not grant reuse rights. No open-source license is granted by this repository.

Keep personal notes, raw media, screenshots, credentials, generated output, and dependencies outside version control. Make feature changes on branches and run the checks before deploying. Git commits preserve earlier versions; Cloudflare deployment history supports operational rollbacks.
