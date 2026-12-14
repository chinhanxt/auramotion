#!/usr/bin/env bash
# Cài rea-video (https://github.com/JuneYaooo/rea-video) vào venv riêng rồi in dòng REA_VIDEO_BIN để thêm vào .env.
# Dùng cho: AI cắt video theo câu lệnh (rút khung hình) và bắt chước phong cách video mẫu (bóc tách cảnh).
# Có uv thì dùng uv + Python 3.12 (opencv/onnxruntime có bản dựng sẵn; máy thiếu python3-venv vẫn cài được).
set -euo pipefail
DIR="${REA_VIDEO_HOME:-$HOME/.local/share/rea-video}"
SRC="git+https://github.com/JuneYaooo/rea-video"
UV="$(command -v uv || true)"
[ -z "$UV" ] && [ -x "$HOME/.local/bin/uv" ] && UV="$HOME/.local/bin/uv"
if [ -n "$UV" ]; then
  "$UV" venv -q --python "${REA_PYTHON:-3.12}" "$DIR/venv"
  "$UV" pip install -q --python "$DIR/venv/bin/python" "$SRC"
else
  python3 -m venv "$DIR/venv"
  "$DIR/venv/bin/pip" install -q --upgrade pip
  "$DIR/venv/bin/pip" install -q "$SRC"
fi
"$DIR/venv/bin/rea-video" --help >/dev/null
echo "REA_VIDEO_BIN=$DIR/venv/bin/rea-video"
