#!/bin/bash
# 一条命令重新生成全部模型和贴图：tools/blender/build.sh
#   tools/blender/build.sh            全部重来（约二十五分钟，主要是烘焙）
#   tools/blender/build.sh a          只重做一套图集：a 气缸  b 机匣机架桨前盖  c 齿轮曲轴连杆  d 前两台的工具  e 之后公用的六件工具
#   tools/blender/build.sh stills     用同样的模型和材质渲 Cycles 标杆静帧，放在 tools/blender/build/
# 要有 Blender 5.x 和 node。别的位置的 Blender 用 BLENDER=路径 指定
set -euo pipefail
cd "$(dirname "$0")"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
run() { "$BLENDER" -b --factory-startup --python-exit-code 1 --python "$@" 2>&1 | grep --line-buffered -vE '^Fra|^$|Saved|Info: |quit$' || true; test "${PIPESTATUS[0]}" -eq 0; }
if [ "${1:-}" = stills ]; then run still.py; exit; fi
[ -d node_modules/meshoptimizer ] || npm install --silent --no-audit --no-fund
mkdir -p ../../assets/engine ../../assets/tools
for k in ${1:-a c b d e}; do case $k in a | c) r=4096 ;; *) r=2048 ;; esac; echo "== 图集 $k，$r"; run build.py -- "$k" "$r"; done
node pack.mjs
du -ch ../../assets/engine/* ../../assets/tools/* | tail -n 1
