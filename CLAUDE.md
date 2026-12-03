# CLAUDE.md

This is meowhub's Seerr: upstream Seerr plus one setting, ported onto each release. Everything else in this
checkout is upstream's and its own docs (`README.md`, `docs/`) are about upstream.

**Read first, in order:** [MEOWHUB.md](MEOWHUB.md) (what the port is, how to test, build and update it), then
[meowhub/state.md](meowhub/state.md) and [meowhub/deploys.md](meowhub/deploys.md). For how skye works and the
house rules every repo shares: `~/repos/ai-instructions/CLAUDE.md` and
`~/repos/ai-instructions/repo-conventions.md`. The running service is defined in `~/repos/meowhub-stacks`
(`compose/media-server/compose.yaml`, `seerr`); read its `AGENTS.md` before changing how it is deployed.

**Never, without skye's word:** push anything to `seerr-team/seerr` or open an issue or pull request there
(offering the port upstream for #2235 is hers to decide); deploy a new image; force-push except the
`meowhub` rebase that MEOWHUB.md describes.

**Always:** the image is built from a committed HEAD by `./install.sh`, never from a dirty tree; with the
setting off, the code must behave exactly as upstream's, and every change carries a `meowhub:` comment.
