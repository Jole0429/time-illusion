#!/usr/bin/env bash
# 构建并发布到 GitHub Pages（gh-pages 分支）
# 用法：bash scripts/deploy-pages.sh
set -euo pipefail
cd "$(dirname "$0")/.."

npm run build
node scripts/make-standalone.mjs play-offline.html

REMOTE="$(git remote get-url origin)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cp -r dist/. "$TMP/"
printf 'User-agent: *\nAllow: /\n' > "$TMP/robots.txt"

cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="deploy-bot" -c user.email="deploy-bot@users.noreply.github.com" \
    commit -q -m "deploy: $(date '+%Y-%m-%d %H:%M')"
git remote add origin "$REMOTE"
git push -f origin gh-pages

echo "已推送 gh-pages，约 30-60 秒后生效：https://jole0429.github.io/time-illusion/"
