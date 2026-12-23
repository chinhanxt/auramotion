#!/usr/bin/env bash
# Đường ra nước ngoài CHỈ cho Muse: container gluetun mở proxy HTTP ở 127.0.0.1:$MUSE_VPN_PORT, mạng của máy giữ nguyên.
# Muse chỉ cho tạo video khi thấy IP ở nước được hỗ trợ (ảnh và chat thì không cần). Đã thử tạo video thật được: JP, US (KR bị Muse từ chối).
# Dùng: bash scripts/muse-vpn.sh start|stop|restart|status|run   (run = chạy trước mặt, cho systemd)
# Nguồn VPN: data/vpn/us.conf (WireGuard riêng) nếu có; không có thì tự chọn relay miễn phí của VPN Gate ở các nước
# trong MUSE_VPN_COUNTRIES (Nhật có vài chục relay, Mỹ chỉ vài cái). Cứ 20 giây kiểm tra 1 lần, mất đường ra thì
# nối lại hoặc đổi relay.
# .env: MUSE_VPN_PORT, MUSE_VPN_COUNTRIES, MUSE2API_BROWSER_PROXY=http://127.0.0.1:<cổng đó>,
#       MUSE2API_VIDEO_COUNTRY=<cùng danh sách nước>
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
env_of() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"'"; }
PORT="${MUSE_VPN_PORT:-$(env_of MUSE_VPN_PORT)}"; PORT="${PORT:-18615}"
COUNTRIES="${MUSE_VPN_COUNTRIES:-$(env_of MUSE_VPN_COUNTRIES)}"; COUNTRIES="${COUNTRIES:-JP,US}"
NAME="${MUSE_VPN_NAME:-auramotion-muse-vpn}"
IMAGE="${MUSE_VPN_IMAGE:-qmcgaw/gluetun@sha256:6de0e8b9654e44b83eb74b78777b5d8acd05d157362bdd990086745a7412a468}"
DIR="$ROOT/data/vpn"; PID="$ROOT/data/muse-vpn.pid"; LOG="$ROOT/data/logs/muse-vpn.log"
mkdir -p "$DIR/relay" "$ROOT/data/logs"; chmod 700 "$DIR"

say() { echo "$(date '+%F %T') $*"; }
loc() { curl -s -m 8 -x "http://127.0.0.1:${1:-$PORT}" https://www.cloudflare.com/cdn-cgi/trace | sed -n 's/^loc=//p'; }
loc_ok() { [ -n "$1" ] && [[ ",$COUNTRIES," == *",$1,"* ]]; } # loc_ok <nước>
muse_ok() { [ "$(curl -s -m 20 -o /dev/null -w '%{http_code}' -x "http://127.0.0.1:${1:-$PORT}" https://muse.ai/)" = 200 ]; }
# Chờ tối đa $1 giây tới khi ra ở nước cho phép và mở được muse.ai.
wait_us() {
  local end=$((SECONDS + $1))
  while [ $SECONDS -lt $end ]; do
    if loc_ok "$(loc)"; then muse_ok && return 0; fi
    sleep 2
  done
  return 1
}

up() { # up <tên container> <cổng> <file cấu hình> [restart policy]
  local vpn=(-e VPN_TYPE=wireguard -v "$3:/gluetun/wireguard/wg0.conf:ro")
  [[ "$3" == *.conf ]] || vpn=(-e VPN_TYPE=openvpn -e OPENVPN_CUSTOM_CONFIG=/gluetun/custom.conf -e OPENVPN_USER=vpn
    -e OPENVPN_PASSWORD=vpn -e OPENVPN_CIPHERS=AES-128-CBC,AES-256-GCM,AES-128-GCM -v "$3:/gluetun/custom.conf:ro")
  docker rm -f "$1" >/dev/null 2>&1
  docker run -d --name "$1" --restart "${4:-unless-stopped}" --cap-add NET_ADMIN --device /dev/net/tun \
    --log-opt max-size=1m --log-opt max-file=2 -p "127.0.0.1:$2:8888" \
    -e VPN_SERVICE_PROVIDER=custom -e HTTPPROXY=on -e BLOCK_MALICIOUS=off "${vpn[@]}" "$IMAGE" >/dev/null
}

# Gộp danh sách VPN Gate mới vào các relay đã biết (danh sách đổi liên tục, relay cũ thường vẫn sống), thăm dò
# song song rồi in tên file của relay đang mở cổng: relay từng dùng được trước, sau đó tới relay nhanh.
relays() {
  curl -sf -m 40 https://www.vpngate.net/api/iphone/ -o "$DIR/list.csv.new" && mv "$DIR/list.csv.new" "$DIR/list.csv"
  python3 -I - "$DIR" "$COUNTRIES" <<'PY'
import base64, csv, pathlib, re, socket, sys, time
from concurrent.futures import ThreadPoolExecutor
root = pathlib.Path(sys.argv[1]); pool = root / "relay"; countries = sys.argv[2].split(",")
# Chỉ giữ các dòng cấu hình cần thiết của file tải về.
KEEP = {"client", "dev", "proto", "remote", "cipher", "auth", "resolv-retry", "nobind", "persist-key", "persist-tun", "verb"}
speed = {}
try:
    rows = list(csv.reader(l for l in (root / "list.csv").read_text(errors="ignore").splitlines() if not l.startswith("*")))
except OSError:
    rows = []
for d in (dict(zip([c.lstrip("#") for c in rows[0]], r)) for r in rows[1:]):
    if d.get("CountryShort") not in countries or not re.fullmatch(r"[0-9.]+", d.get("IP", "")):
        continue
    text = base64.b64decode(d.get("OpenVPN_ConfigData_Base64") or "").decode(errors="ignore").replace("\r", "")
    blocks = re.findall(r"^<(ca|cert|key)>\n(.*?)^</\1>", text, re.S | re.M)
    plain = re.sub(r"^<(\w+)>\n.*?^</\1>", "", text, flags=re.S | re.M)
    lines = [l for l in plain.splitlines() if l.split() and l.split()[0] in KEEP]
    if any(l.startswith("remote ") for l in lines) and any(n == "ca" for n, _ in blocks):
        (pool / f"{d['IP']}.ovpn").write_text("\n".join(lines + [f"<{n}>\n{b}</{n}>" for n, b in blocks]) + "\n")
        speed[d["IP"]] = int(d["Speed"] or 0)
good = (root / "good").read_text().split() if (root / "good").exists() else []

def alive(f):
    if f.name not in good and time.time() - f.stat().st_mtime > 14 * 86400:
        f.unlink()
        return None
    text = f.read_text()
    m = re.search(r"^remote (\S+) (\d+)", text, re.M)
    if not m:
        return None
    if re.search(r"^proto tcp", text, re.M):
        try:
            socket.create_connection((m[1], int(m[2])), timeout=5).close()
        except OSError:
            return None
    return f.name

with ThreadPoolExecutor(32) as ex:
    up = [n for n in ex.map(alive, sorted(pool.glob("*.ovpn"))) if n]
# good: mới dùng được nằm cuối file → xếp trước.
up.sort(key=lambda n: (-good.index(n) if n in good else 1, -speed.get(n[:-5], 0)))
print("\n".join(up))
PY
}

# Nối thử tối đa 4 relay cùng lúc (cổng PORT+1..4), in relay đầu tiên ra ở nước cho phép và mở được muse.ai.
race() {
  local i n=0 end won=""; local files=("$@")
  for f in "${files[@]}"; do n=$((n + 1)); up "$NAME-try$n" $((PORT + n)) "$DIR/relay/$f" no; done
  end=$((SECONDS + 60))
  while [ -z "$won" ] && [ $SECONDS -lt $end ]; do
    sleep 3
    for i in $(seq $n); do
      if loc_ok "$(curl -s -m 4 -x "http://127.0.0.1:$((PORT + i))" https://www.cloudflare.com/cdn-cgi/trace | sed -n 's/^loc=//p')" \
        && muse_ok $((PORT + i)); then won="${files[$((i - 1))]}"; break; fi
    done
  done
  clean_tries
  echo "$won"
}
clean_tries() { docker ps -aq -f "name=^$NAME-try" | xargs -r docker rm -f >/dev/null 2>&1; }

use() { # use <relay>: nối vào cổng chính, nhớ relay dùng được
  up "$NAME" "$PORT" "$DIR/relay/$1" && wait_us 50 || return 1
  { grep -vxF "$1" "$DIR/good" 2>/dev/null; echo "$1"; } | tail -20 > "$DIR/good.new"; mv "$DIR/good.new" "$DIR/good"
  say "đã nối relay ${1%.ovpn}, ra ở $(loc)"
}

connect() {
  if [ -f "$DIR/us.conf" ]; then
    up "$NAME" "$PORT" "$DIR/us.conf" && wait_us 60 && { say "đã nối WireGuard us.conf, ra ở $(loc)"; return 0; }
    say "us.conf không ra được nước cho phép ($COUNTRIES), thử lại sau"
    return 1
  fi
  local list won
  mapfile -t list < <(relays | grep .)
  say "relay $COUNTRIES đang mở cổng: ${#list[@]}/$(ls "$DIR/relay" | wc -l)"
  docker rm -f "$NAME" >/dev/null 2>&1
  while [ ${#list[@]} -gt 0 ]; do
    won="$(race "${list[@]:0:4}")"
    if [ -n "$won" ] && use "$won"; then return 0; fi
    say "không dùng được: ${list[*]:0:4}"
    list=("${list[@]:4}")
  done
  say "chưa có relay nào dùng được"
  return 1
}

run() {
  local bad=0 n=0
  clean_tries # container thử còn sót nếu lần trước tắt máy giữa chừng
  trap 'clean_tries; exit 0' TERM INT
  say "giữ đường ra $COUNTRIES cho Muse ở 127.0.0.1:$PORT"
  while true; do
    n=$((n + 1))
    # Mỗi 2 phút mở thử chính muse.ai: relay còn mạng nhưng Muse không vào được thì cũng phải đổi.
    if loc_ok "$(loc)" && { [ $bad -eq 0 ] && [ $((n % 6)) -ne 0 ] || muse_ok || muse_ok; }; then
      [ $bad -eq 0 ] || say "đường ra đã có lại"
      bad=0; sleep 20; continue
    fi
    bad=$((bad + 1))
    # Lần đầu hỏng: chờ gluetun tự nối lại rồi mới đổi.
    if [ $bad -eq 1 ] && docker ps -q -f "name=^$NAME$" | grep -q .; then sleep 15; continue; fi
    if connect; then bad=0; else sleep 30; fi
  done
}

alive() { [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; }
stop() {
  alive && { kill -TERM -- "-$(cat "$PID")" 2>/dev/null || kill "$(cat "$PID")"; }
  rm -f "$PID"; clean_tries; docker rm -f "$NAME" >/dev/null 2>&1; echo "muse-vpn đã dừng"
}
start() {
  if ! alive; then setsid bash "$0" run >> "$LOG" 2>&1 < /dev/null & echo $! > "$PID"; fi
  wait_us 110 && echo "muse-vpn: Muse ra mạng ở $(loc) (127.0.0.1:$PORT)" || { echo "muse-vpn: chưa có đường ra, đang thử tiếp, xem $LOG" >&2; return 1; }
}

case "${1:-status}" in
  run) run ;;
  start) start ;;
  stop) stop ;;
  restart) stop; start ;;
  status) l="$(loc)"; echo "muse-vpn: ${l:-không có mạng} (127.0.0.1:$PORT)"; loc_ok "$l" ;;
  *) echo "dùng: $0 start|stop|restart|status|run" >&2; exit 2 ;;
esac
