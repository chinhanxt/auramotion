#!/usr/bin/env bash
# rea-video giả cho test, in/ghi giống rea-video thật:
#   tiles <video> ... --out <file>      chép ảnh mẫu ra --out, in JSON {tiles, times}
#   decompose <video> ... --out <dir>   ghi <dir>/breakdown.json (2 cảnh) + shots/shot_00N.jpg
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
sample="$(dirname "$0")/sample.png"
case "$cmd" in
  tiles)
    cp "$sample" "$out"
    printf '{"tiles": ["%s"], "times": [0.0, 0.25, 0.5, 0.75]}\n' "$out" ;;
  decompose)
    mkdir -p "$out/shots"
    cp "$sample" "$out/shots/shot_001.jpg"
    cp "$sample" "$out/shots/shot_002.jpg"
    printf '{"shots": [{"index": 1, "start": 0.0, "end": 2.5}, {"index": 2, "start": 2.5, "end": 6.0}]}\n' > "$out/breakdown.json"
    printf '{"out": "%s", "shots": 2}\n' "$out" ;;
  *) echo "unsupported $cmd" >&2; exit 2 ;;
esac
