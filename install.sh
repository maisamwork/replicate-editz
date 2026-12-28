#!/usr/bin/env bash
# Make this skill available in every new chat: link this folder into the skill folders of the assistants found.
#   bash install.sh            link (the folder stays where it is; move it, then run this again)
#   bash install.sh --copy     copy instead of link (for setups that don't follow links)
#   bash install.sh --remove   take the links/copies out again
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NAME="video-replicate"
MODE="${1:-link}"

targets=("$HOME/.claude/skills")
[ -d "$HOME/.codex" ] && targets+=("$HOME/.codex/skills")
[ -d "$HOME/.agents" ] && targets+=("$HOME/.agents/skills")

for dir in "${targets[@]}"; do
  dest="$dir/$NAME"
  if [ "$MODE" = "--remove" ]; then
    if [ -L "$dest" ]; then rm "$dest"; echo "removed link $dest";
    elif [ -d "$dest" ] && [ -f "$dest/SKILL.md" ] && [ "$(cd "$dest" && pwd -P)" != "$HERE" ]; then
      mv "$dest" "$dest.removed-$(date +%Y%m%d%H%M%S)"; echo "moved copy aside: $dest.removed-*";
    fi
    continue
  fi
  mkdir -p "$dir"
  if [ -L "$dest" ]; then rm "$dest"; fi
  if [ -e "$dest" ]; then
    if [ "$(cd "$dest" && pwd -P)" = "$HERE" ]; then echo "already here: $dest"; continue; fi
    backup="$dest.backup-$(date +%Y%m%d%H%M%S)"
    mv "$dest" "$backup"
    echo "an older copy was moved to $backup"
  fi
  if [ "$MODE" = "--copy" ]; then
    cp -R "$HERE" "$dest"; echo "copied to $dest"
  else
    ln -s "$HERE" "$dest"; echo "linked $dest -> $HERE"
  fi
done

[ "$MODE" = "--remove" ] && exit 0
echo
if command -v python3 >/dev/null 2>&1; then
  python3 "$HERE/scripts/vr.py" doctor || echo "Install what is marked MISSING above, then run: python3 \"$HERE/scripts/vr.py\" doctor"
  python3 "$HERE/scripts/vr.py" build --quiet || true
else
  echo "Python 3 is missing: https://www.python.org/downloads/"
fi
echo
echo "Done. Open a new chat and say: \"open the effects sheet\" or \"copy the editing of <link>\"."
