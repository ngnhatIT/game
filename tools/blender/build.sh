#!/bin/sh
# Dựng lại model: `npm run models` cho tất cả, `npm run models -- knight` cho một. Cần Blender 5.3 trong PATH.
set -e
cd "$(dirname "$0")/../.."
for type in ${*:-necromancer barbarian sorceress paladin ghoul cultist knight boss}; do
  case $type in necromancer) atlas=2048 ;; boss) atlas=1536 ;; *) atlas=1024 ;; esac
  blender --background --factory-startup --python-exit-code 1 --python "tools/blender/$type.py" -- "public/models/$type.glb" $atlas
done
