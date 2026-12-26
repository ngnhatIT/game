#!/bin/sh
# Dựng lại model: `npm run models` cho tất cả, `npm run models -- knight` cho một. Cần Blender 5.3 trong PATH.
set -e
cd "$(dirname "$0")/../.."
for type in ${*:-necromancer barbarian sorceress paladin ghoul cultist knight boss skeleton skelmage golem archer hound brute wraith matron colossus}; do
  case $type in necromancer) atlas=2048 ;; boss) atlas=1536 ;; skeleton | skelmage | golem | archer | hound | brute | wraith) atlas=512 ;; *) atlas=1024 ;; esac
  # skeleton.py là bộ xương dùng chung nên hai lính có tên script riêng
  case $type in skeleton) script=skelet_warrior ;; skelmage) script=skelet_mage ;; *) script=$type ;; esac
  blender --background --factory-startup --python-exit-code 1 --python "tools/blender/$script.py" -- "public/models/$type.glb" $atlas
done
