#!/usr/bin/env bash
# Cài rea-video (https://github.com/JuneYaooo/rea-video) vào venv riêng rồi in dòng REA_VIDEO_BIN để thêm vào .env.
# Dùng cho: AI cắt video theo câu lệnh (rút khung hình) và bắt chước phong cách video mẫu (bóc tách cảnh).
set -euo pipefail
DIR="${REA_VIDEO_HOME:-$HOME/.local/share/rea-video}"
python3 -m venv "$DIR/venv"
"$DIR/venv/bin/pip" install -q --upgrade pip
"$DIR/venv/bin/pip" install -q "git+https://github.com/JuneYaooo/rea-video"
"$DIR/venv/bin/rea-video" --help >/dev/null
echo "REA_VIDEO_BIN=$DIR/venv/bin/rea-video"
