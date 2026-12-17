#!/bin/bash
# Copies the 11 trader skills into ~/Desktop/floorsheet-viewer/.claude/skills (existing versions are overwritten)
set -e
DEST="$HOME/Desktop/floorsheet-viewer/.claude/skills"
mkdir -p "$DEST"
cp -R "$(dirname "$0")/floorsheet-viewer/.claude/skills/." "$DEST/"
echo "Installed to $DEST"; ls "$DEST"
