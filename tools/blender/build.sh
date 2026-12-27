#!/bin/sh
# Dựng lại model: `npm run models` cho tất cả, `npm run models -- knight` cho một, `npm run models -- outfits/grave` cho một bộ trang phục, `npm run models -- props/town` cho một gói đạo cụ (`ATLAS=512` để xem nhanh). Cần Blender 5.3 trong PATH.
set -e
cd "$(dirname "$0")/../.."
for type in ${*:-necromancer barbarian sorceress paladin amazon ghoul cultist knight boss skeleton skelmage golem archer hound brute wraith revenant shard matron colossus abbess $(cd tools/blender && ls outfits/[!_]*.py props/[!_]*.py | sed 's/\.py$//')}; do
  case $type in necromancer | paladin | amazon | props/*) atlas=${ATLAS:-2048} ;; boss) atlas=1536 ;; skeleton | skelmage | golem | archer | hound | brute | wraith | revenant) atlas=512 ;; shard) atlas=256 ;; *) atlas=1024 ;; esac
  # skeleton.py là bộ xương dùng chung nên hai lính có tên script riêng
  case $type in skeleton) script=skelet_warrior ;; skelmage) script=skelet_mage ;; *) script=$type ;; esac
  blender --background --factory-startup --python-exit-code 1 --python "tools/blender/$script.py" -- "public/models/$type.glb" $atlas
done
