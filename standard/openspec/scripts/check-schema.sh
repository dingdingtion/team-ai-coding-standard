#!/bin/sh
# 团队 OpenSpec 校验入口：校验定制 Schema 结构与模板，再委托原生 openspec validate --strict
# 用法：sh .ai-standard/openspec/scripts/check-schema.sh [--change <change-id>] [--project <root>]
# 结论：PASS / FAIL / NEEDS_HUMAN_REVIEW；FAIL 时退出码为 1，可用于 CI 门禁。

SCHEMA=team-spec-driven
PROJECT=$(pwd)
CHANGE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --change) CHANGE="$2"; shift 2 ;;
    --project) PROJECT="$2"; shift 2 ;;
    *) echo "未知参数：$1"; echo "结论：FAIL"; exit 1 ;;
  esac
done
PROJECT=$(CDPATH= cd -- "$PROJECT" && pwd)

echo
echo "[check-schema] OpenSpec 定制 Schema 与工件校验 (${SCHEMA})"

CFG="$PROJECT/openspec/config.yaml"
if [ ! -f "$CFG" ]; then
  echo '  ✘ OpenSpec 配置：缺少 openspec/config.yaml，可执行 build-config.sh 生成'
  echo '结论：FAIL'
  exit 1
fi
if ! grep -Eq "^schema:[[:space:]]*${SCHEMA}[[:space:]]*\$" "$CFG"; then
  echo "  ✘ OpenSpec 配置：schema 必须为 $SCHEMA"
  echo '结论：FAIL'
  exit 1
fi
echo "  ✔ OpenSpec 配置：schema: $SCHEMA"

if [ ! -f "$PROJECT/openspec/schemas/$SCHEMA/schema.yaml" ]; then
  echo "  ✘ 缺少项目本地定制 Schema：openspec/schemas/$SCHEMA/schema.yaml（可执行 npx ai-dev-standard sync）"
  echo '结论：FAIL'
  exit 1
fi

if ! command -v openspec >/dev/null 2>&1; then
  echo '  ! 未找到 openspec CLI，跳过 Schema 结构与原生工件校验（请安装 @fission-ai/openspec）'
  echo '结论：NEEDS_HUMAN_REVIEW'
  exit 0
fi

cd "$PROJECT" || exit 1
if ! openspec schema validate "$SCHEMA"; then
  echo "  ✘ 定制 Schema 结构或模板无效：$SCHEMA"
  echo '结论：FAIL'
  exit 1
fi
echo "  ✔ 定制 Schema：$SCHEMA 结构与 4 份模板有效"

if [ -n "$CHANGE" ]; then
  set -- validate "$CHANGE" --strict --no-interactive
else
  set -- validate --all --strict --no-interactive
fi
if openspec "$@"; then
  echo '结论：PASS'
else
  echo '结论：FAIL'
  exit 1
fi
