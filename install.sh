#!/usr/bin/env bash
# Builds meowhub-seerr:<meowhub/IMAGE_TAG> from this checkout's HEAD and loads it into Docker.
#
# The box's Docker has no buildx, and upstream's Dockerfile needs BuildKit (RUN --mount=type=cache,
# COPY --exclude), so BuildKit runs as a throwaway privileged container and hands back a tarball.
# The build context is a clean `git archive HEAD`, so nothing uncommitted reaches the image.
#
#   ./install.sh           build and load the image (refuses a dirty tree)
#   ./install.sh --check   read only: does the image exist, and was it built from HEAD?
set -euo pipefail
cd "$(dirname "$0")"
# meowhub-host's `install.sh --all` runs this as root in skye's clone; git refuses that ownership mix
# unless told this one directory is safe.
git(){ command git -c safe.directory="$PWD" "$@"; }

TAG="$(tr -d '[:space:]' < meowhub/IMAGE_TAG)"
IMAGE="meowhub-seerr:$TAG"
BUILDKIT="moby/buildkit:v0.35.0"
SOURCE="https://github.com/nekoskyex/meowhub-seerr"
SHA="$(git rev-parse HEAD)"

if [ "${1:-}" = "--check" ]; then
  rev="$(sudo docker image inspect "$IMAGE" \
    --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' 2>/dev/null || true)"
  if [ -z "$rev" ]; then echo "MISSING $IMAGE"; exit 1; fi
  if [ "$rev" != "$SHA" ]; then echo "STALE $IMAGE was built from $rev; HEAD is $SHA"; exit 1; fi
  echo "OK $IMAGE was built from HEAD $SHA"
  exit 0
fi

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "install.sh: uncommitted changes; commit first (the image is built from HEAD)" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'sudo rm -rf "$work"' EXIT
mkdir -p "$work/ctx" "$work/out"
git archive HEAD | tar -x -C "$work/ctx"

sudo docker run --rm --privileged \
  -v "$work/ctx":/ctx:ro -v "$work/out":/out \
  --entrypoint buildctl-daemonless.sh "$BUILDKIT" build \
  --frontend dockerfile.v0 --local context=/ctx --local dockerfile=/ctx \
  --opt build-arg:COMMIT_TAG="$SHA" \
  --opt label:org.opencontainers.image.revision="$SHA" \
  --opt label:org.opencontainers.image.source="$SOURCE" \
  --opt label:org.opencontainers.image.version="$TAG" \
  --output type=docker,name="$IMAGE",dest=/out/image.tar

sudo docker load -i "$work/out/image.tar"
echo "built $IMAGE from $SHA"
