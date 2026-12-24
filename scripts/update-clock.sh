#!/bin/bash
# HUB75 Smart Clock updater. Run with: make update
#
# This only ever pulls. It never commits or pushes, and needs no GitHub login.
# Per-clock settings (/etc/hub75-clock/*.yaml) are never touched.
# If the new build does not stay up, the previous one is put back.
#
# Building on a Pi Zero is very slow. To install a binary built elsewhere:
#   PREBUILT=/path/to/hub75_clock bash scripts/update-clock.sh
# It needs a checksum beside it, made on the build machine with:
#   sha256sum hub75_clock > hub75_clock.sha256

set -euo pipefail

CLOCK_DIR="${CLOCK_DIR:-/opt/hub75-clock}"
CONFIG_DIR="${CONFIG_DIR:-/etc/hub75-clock}"
SERVICE="${SERVICE:-hub75-clock}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/hub75-clock}"
PREBUILT="${PREBUILT:-}"
REPO_DIR="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
BINARY="${PREBUILT:-$REPO_DIR/clock-cpp/build/hub75_clock}"

say()  { echo "[update] $*"; }
fail() { echo "[update] ERROR: $*" >&2; exit 1; }

# The checkout must be clean, so nothing local can be lost or mixed in.
pull_code() {
    local branch before
    branch="$(git -C "$REPO_DIR" rev-parse --abbrev-ref HEAD)"
    before="$(git -C "$REPO_DIR" rev-parse --short HEAD)"
    [ "$branch" != HEAD ] || fail "$REPO_DIR is not on a branch"
    [ -z "$(git -C "$REPO_DIR" status --porcelain --untracked-files=no)" ] \
        || fail "$REPO_DIR has local edits. Move or discard them first: git -C $REPO_DIR status"

    say "pulling $branch..."
    GIT_TERMINAL_PROMPT=0 git -C "$REPO_DIR" -c credential.helper= fetch --quiet origin \
        "+refs/heads/$branch:refs/remotes/origin/$branch"
    git -C "$REPO_DIR" merge --ff-only --quiet "origin/$branch" \
        || fail "this clock has commits that GitHub does not. Nothing was changed."
    say "$before -> $(git -C "$REPO_DIR" rev-parse --short HEAD)"
}

build() {
    if [ -n "$PREBUILT" ]; then
        [ -f "$PREBUILT" ] || fail "no such file: $PREBUILT"
        (cd "$(dirname "$PREBUILT")" && sha256sum --check --status "$(basename "$PREBUILT").sha256") \
            || fail "$PREBUILT does not match its .sha256 file. Copy it again."
        say "using $PREBUILT"
        return 0
    fi
    say "building..."
    cmake -S "$REPO_DIR/clock-cpp" -B "$REPO_DIR/clock-cpp/build"
    cmake --build "$REPO_DIR/clock-cpp/build"
}

# Copy the repo version over the installed one. Anything replaced or removed goes to $1.
sync_files() {
    local backup="$1" dir
    for dir in themes sprites sprite-animations scenes; do
        sudo mkdir -p "$CONFIG_DIR/$dir"
        sudo rsync -rt --checksum --delete --chmod=D755,F644 \
            --backup --backup-dir="$backup/$dir" "$REPO_DIR/$dir/" "$CONFIG_DIR/$dir/"
        # Things that belong to one household, such as names, never go in the repo.
        if sudo test -d "$CONFIG_DIR/private/$dir"; then
            sudo rsync -rt --checksum --chmod=D755,F644 "$CONFIG_DIR/private/$dir/" "$CONFIG_DIR/$dir/"
        fi
    done
    sudo mkdir -p "$CLOCK_DIR/fonts"
    sudo rsync -rt --checksum --chmod=D755,F644 "$REPO_DIR/fonts/" "$CLOCK_DIR/fonts/"
    sudo mkdir -p "$CLOCK_DIR/tools"
    sudo install -m 0644 "$REPO_DIR/tools/ld2410-tuner.html" "$CLOCK_DIR/tools/"
    sudo install -m 0755 "$REPO_DIR/tools/ld2410-tuner.py" "$CLOCK_DIR/tools/"
    if [ ! -f "$CONFIG_DIR/animations.yaml" ]; then
        sudo install -m 0644 "$REPO_DIR/clock-cpp/animations.example.yaml" "$CONFIG_DIR/animations.yaml"
    fi
}

# Up means: active, and still the same process 15 seconds later.
stays_up() {
    local pid
    sleep 3
    pid="$(systemctl show -p MainPID --value "$SERVICE")"
    [ "$pid" != 0 ] || return 1
    sleep 15
    systemctl is-active --quiet "$SERVICE" \
        && [ "$(systemctl show -p MainPID --value "$SERVICE")" = "$pid" ]
}

restore_files() {
    local backup="$1" dir
    for dir in themes sprites sprite-animations scenes; do
        if sudo test -d "$backup/$dir"; then
            sudo rsync -rt "$backup/$dir/" "$CONFIG_DIR/$dir/"
        fi
    done
}

swap_binary() {
    local backup="$1"
    sudo install -m 0755 "$BINARY" "$CLOCK_DIR/hub75_clock.new"
    if [ -f "$CLOCK_DIR/hub75_clock" ]; then
        sudo cp -p "$CLOCK_DIR/hub75_clock" "$CLOCK_DIR/hub75_clock.previous"
    fi
    sudo mv "$CLOCK_DIR/hub75_clock.new" "$CLOCK_DIR/hub75_clock"

    say "restarting..."
    if sudo systemctl restart "$SERVICE" && stays_up; then
        say "running."
        return 0
    fi

    sudo journalctl -u "$SERVICE" -n 20 --no-pager >&2 || true
    [ -f "$CLOCK_DIR/hub75_clock.previous" ] || fail "the clock did not start and there is no previous version"
    say "the new version did not stay up. Putting the previous one back..."
    sudo cp -p "$CLOCK_DIR/hub75_clock.previous" "$CLOCK_DIR/hub75_clock"
    restore_files "$backup"
    sudo systemctl restart "$SERVICE" || true
    stays_up || fail "the previous version did not start either. See: make logs"
    fail "update failed. The previous version is running again."
}

prune_backups() {
    sudo find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name '20*' | sort | head -n -3 \
        | while read -r old; do sudo rm -rf -- "$old"; done
}

main() {
    if [ "${1:-}" != --after-pull ]; then
        pull_code
        # Carry on with the version of this script that was just pulled.
        export PREBUILT
        exec bash "$REPO_DIR/scripts/update-clock.sh" --after-pull
    fi
    local backup
    backup="$BACKUP_ROOT/$(date +%Y%m%d-%H%M%S)"
    build
    sudo mkdir -p "$backup"
    sync_files "$backup"
    swap_binary "$backup"
    prune_backups
    say "done."
}

main "$@"
exit
