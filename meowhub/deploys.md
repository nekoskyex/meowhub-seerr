# Deploys

What actually went live, newest last. The service itself is defined in meowhub-stacks
(`compose/media-server/compose.yaml`, `seerr`), whose `docs/deploys.md` logs the same deploys from its side.

## 2026-12-02 21:24 Chicago: meowhub-seerr 3.5.2-avail1 live as seerr

Commit: `999de1f` (image `meowhub-seerr:3.5.2-avail1`, `./install.sh`); meowhub-stacks `9b1ad1b`, synced 21:24.
Applied by: the coordinator, on skye's word (2026-12-02, "all as recommended").
Manual steps: the database backup `~/backups/seerr-before-3.5.2-2026-12-02-2120.dump`; a rehearsal on a copy of it
  (see meowhub-stacks `docs/deploys.md`, same date). Replaces `samohtxotom/seerr:radarr-sonarr-priority`.
Watch: the setting stayed on (`settings.json`, `"prioritizeRadarrSonarr": true`); availability now follows
  Radarr and Sonarr only.
Rollback: meowhub-stacks' entry for this deploy (old image plus restoring the dump; migrations are one-way).
