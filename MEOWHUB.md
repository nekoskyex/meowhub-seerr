# meowhub-seerr

Seerr as it runs on meowhub: an upstream release plus one setting upstream does not have yet,
**Use Radarr/Sonarr for Availability** (`prioritizeRadarrSonarr`, Settings > General, "Advanced").
skye needs it: availability comes from Sonarr and Radarr, not from Plex.

The setting came from `samohtxotom/seerr` (branch `feature/radarr-sonarr-priority`, April 2026, on an
upstream `develop` of 2026-04-21). That fork stopped there and missed every Seerr security fix since,
so from 3.5.2 the setting is ported here onto each upstream release instead. The upstream request is
[seerr-team/seerr#2235](https://github.com/seerr-team/seerr/issues/2235). **Once upstream ships it, retire
this repo** and point meowhub-stacks back at the upstream image.

## Branches

| Branch | What it is |
|---|---|
| `meowhub` (default) | An upstream release tag plus our commits. The image is built from here. |
| `develop` | Upstream's, untouched. |

## What the port changes

With the setting **on** (all of it is gated on `settings.main.prioritizeRadarrSonarr`):

- **Scanner** (`server/lib/scanners/baseScanner.ts`). A media server scan, the only kind that passes a
  `ratingKey` or `jellyfinMediaId`, still records those ids (so "Play on Plex" works) but never changes a
  status or added date and never creates an entry. Radarr and Sonarr scans do all of that, as upstream.
- **Availability sync** (`server/lib/availabilitySync.ts`). The media server is not asked; Radarr and Sonarr
  alone say what still exists. What they no longer have goes back to **UNKNOWN** (requestable again, no
  "deleted" badge), not DELETED, and its service links and ids are cleared.
- **Setting and checkbox**: `server/lib/settings/index.ts`, `src/components/Settings/SettingsMain/index.tsx`,
  `src/i18n/locale/en.json`.

With the setting **off**, behaviour is upstream's. Every change carries a `meowhub:` comment, so
`git grep -n "meowhub:"` lists them all.

Tests: `server/lib/scanners/meowhubPrioritizeArr.test.ts` (7) and the `meowhub:` block at the end of
`server/lib/availabilitySync.test.ts` (4). On 3.5.2 all 324 server tests pass; 6 of the 11 fail with the
port taken out (the other 5 hold either way by design).

## Running the tests (no Node on the box; a throwaway container)

```bash
sudo docker run --rm --user 1000:1000 -e HOME=/home/n -e CI=true \
  -v "$(mktemp -d)":/home/n -v "$PWD":/app -w /app node:22.23.5-alpine3.23 \
  sh -c 'corepack pnpm install --frozen-lockfile && corepack pnpm typecheck:server && corepack pnpm test'
```

Use the Node version in the upstream `Dockerfile`'s first `FROM`. The run leaves `node_modules` (ignored
upstream) and `.pnpm-store/`, `cache/` and `report.xml` in the checkout; list those three in
`.git/info/exclude` on a fresh clone. They never reach the image: `install.sh` builds from `git archive`.

## Building the image

`./install.sh` builds `meowhub-seerr:<meowhub/IMAGE_TAG>` from **HEAD** (a clean `git archive`, so nothing
uncommitted gets in) and loads it into Docker. The box's Docker has no buildx, and upstream's Dockerfile
needs BuildKit (`RUN --mount=type=cache`, `COPY --exclude`), so BuildKit runs as a throwaway privileged
container. `./install.sh --check` says, read only, whether the image exists and was built from HEAD.

The image is local only; nothing is pushed to a registry. meowhub-stacks runs it with `pull_policy: never`,
excluded from watchtower, and Renovate never looks it up (meowhub-stacks `AGENTS.md`, rule 6).

## When upstream releases a new Seerr

Renovate lists it on meowhub-stacks' Dependency Dashboard under **Pending Approval** as a reminder. Do not
tick it until the image exists: the PR it opens only changes the tag.

1. `git fetch upstream --tags`, then `git rebase --onto vX.Y.Z vOLD meowhub` (vOLD is the release the
   branch sits on now). Upstream rewrites these two files often; resolve by re-reading the gated paths
   above rather than taking either side whole.
2. Run the tests (above). All must pass.
3. Set `meowhub/IMAGE_TAG` to `X.Y.Z-avail1`, commit, `./install.sh`.
4. If the release adds database migrations, rehearse first: restore a `pg_dump -Fc seerr` of the servarr
   Postgres into a throwaway `postgres:18-alpine` on an `--internal` network, start the new image against
   it and a copy of `settings.json`, and compare row counts (as done on 2026-12-02, `meowhub/deploys.md`).
5. In meowhub-stacks, change the tag on the `seerr` service (keep the `# renovate:` comment above it at the
   upstream version), push, sync media-server, and log it in both repos' deploy logs.

`git push --force-with-lease origin meowhub` is needed after a rebase; that is this branch's only
force-push, and only by an agent skye has asked to do the update.
