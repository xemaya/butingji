#!/bin/bash
# 一条命令重新生成 V8 的全部模型和贴图：tools/blender/v8/build.sh
#   build.sh            全部重来
#   build.sh e          只重做一套图集：e 缸体缸盖排气管  m 会动的和小零件、四件工具  c 车头
#   build.sh mesh       只重新减面打包，造型和贴图不动
#   build.sh tex        用烤好的结果重新导出贴图再打包，不重烤
#   build.sh check      查穿插和悬空：曲轴转两圈、缸盖掀一遍，不改东西
#   build.sh stills     用同样的模型和材质渲两张 Cycles 标杆图，放在 tools/blender/build/v8/
# JH_BAKE_CPU=1 在 CPU 上烘焙。Metal 报出 Command buffer not completed 请从当前图集重跑。
# 要有 Blender 5.x 和 node。别的位置的 Blender 用 BLENDER=路径 指定。机位存在 cams.json，是从游戏里取出来的
set -euo pipefail
cd "$(dirname "$0")"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
run() { "$BLENDER" -b --factory-startup --python-exit-code 1 --python "$@" 2>&1 | grep --line-buffered -vE '^Fra|^$|Saved|Info: |quit$|  voxel'; }
mkdir -p ../build/v8 ../../../assets/v8
if [ "${1:-}" = stills ]; then run still.py -- "$(cd ../build/v8 && pwd)" 2292 160 all head; exit; fi
if [ "${1:-}" = check ]; then run check.py; exit; fi
[ -d ../node_modules/meshoptimizer ] || (cd .. && npm install --silent --no-audit --no-fund)
if [ "${1:-}" = tex ]; then run tex8.py -- e m c; elif [ "${1:-}" != mesh ]; then for k in ${1:-e m c}; do echo "== 图集 $k"; run build8.py -- "$k" 4096; done; fi
node pack.mjs
du -ch ../../../assets/v8/* | tail -n 1
