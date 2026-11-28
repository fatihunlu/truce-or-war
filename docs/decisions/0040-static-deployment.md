# 0040: Static deployment on GitHub Pages

Date: 2026-11-28. Status: accepted by the owner.

## Context

Stage 1 has no game server (brief, section 4), and M6 lists a static deployment configuration. The build is a static folder with relative paths (`base: './'`), about 3.4 MB, and needs no special response headers: nothing uses `SharedArrayBuffer`, so cross-origin isolation is not required. WebGPU needs a secure context, which every candidate host provides.

## Decision

- **Host:** GitHub Pages, published by GitHub Actions (`.github/workflows/deploy.yml`), not from a `gh-pages` branch.
- **Release branch:** `main`. Work merges into `develop` as before; the owner merges `develop` into `main` to release. Only `main` is published.
- **Trigger:** the deploy runs when CI completes successfully on `main` and builds that same commit (`workflow_run.head_sha`). It can also be started by hand.
- **Address:** `https://fatihunlu.github.io/truce-or-war/` until the owner chooses a custom domain.

## Alternatives considered

- **Render static site:** works from a private repository and supports custom headers and PR previews, but the free plan includes only 5 GB of traffic a month (about 2,000 first visits).
- **Cloudflare Pages:** private repositories, headers and generous free traffic; a second account and service to manage.
- GitHub Pages fits the existing CI, has a 100 GB monthly soft limit, and is free once the repository is public.

## Consequences

- Pages on the free GitHub plan needs a **public** repository; a private one needs GitHub Pro or higher. The site itself is public either way. Making the repository public stays the owner's decision after legal review.
- `workflow_run` workflows start only from the default branch, so `deploy.yml` must be present on `develop`.
- The `github-pages` environment allows the default branch by default; `main` must be added under Settings → Environments → github-pages → Deployment branches.
- Pages sets a short fixed cache time (about 10 minutes) and no custom headers. A new release reaches players within minutes; returning players revalidate files more often than needed.
- Saves live in IndexedDB, which belongs to the site's origin. Moving to a custom domain later leaves earlier saves behind, so the domain should be chosen before a public announcement.
- `determinism.html`, the cross-browser test page, is published with the game. It is harmless and shows nothing to players unless opened directly.
