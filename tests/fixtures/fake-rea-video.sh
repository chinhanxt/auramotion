#!/usr/bin/env bash
# rea-video giả cho test: `tiles <video> ... --out <file>` chép ảnh mẫu ra --out, in JSON như rea-video thật.
#   FAKE_LOG=<file>   ghi tham số mỗi lần chạy
set -eu
[ -n "${FAKE_LOG:-}" ] && printf 'rea-video %s\n' "$*" >> "$FAKE_LOG"
cmd="$1"; shift
out=""
while [ $# -gt 0 ]; do
  case "$1" in
    --out) out="$2"; shift 2 ;;
    *) shift ;;
  esac
done
[ "$cmd" = "tiles" ] || { echo "unsupported $cmd" >&2; exit 2; }
cp "$(dirname "$0")/sample.png" "$out"
printf '{"tiles": ["%s"], "times": [0.0, 0.25, 0.5, 0.75]}\n' "$out"
