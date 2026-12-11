import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { runCli } from "@/server/engines/cli";
import { EngineError } from "@/server/engines/types";

// Lớp chữ bán hàng (tên, giá, ý chính, lời kêu gọi mua) phủ lên video đã ghép, dựng bằng HyperFrames
// (https://github.com/heygen-com/hyperframes: HTML → MP4, dựng từng khung nên lần nào cũng giống nhau).

export const HYPERFRAMES_VERSION = "0.10.33";

export type SalesOverlay = { name: string; price?: string; points: string[]; cta?: string };

const SIZES: Record<string, [number, number]> = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] };
const END_CARD_SEC = 2.6;
const GSAP_FILE = path.resolve("node_modules/gsap/dist/gsap.min.js");

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const r2 = (x: number) => Math.round(x * 100) / 100;

// Trả index.html của composition; video nền nằm ở assets/bg.mp4 (tắt tiếng, tiếng ghép lại sau bằng ffmpeg).
export function salesOverlayHtml(o: SalesOverlay, aspect: string, duration: number): string {
  const [w, h] = SIZES[aspect] ?? SIZES["9:16"];
  const d = r2(Math.max(4, duration));
  const vertical = h > w;
  const scale = Math.min(w, h) / 1080;
  const px = (n: number) => `${Math.round(n * scale)}px`;
  const endAt = r2(Math.max(2, d - END_CARD_SEC));
  const pointsStart = 1.4;
  // Mỗi ý chính cần ≥ 2.2s trên màn hình mới kịp đọc: video ngắn thì bớt ý.
  const fit = Math.max(0, Math.floor((endAt - pointsStart) / 2.2));
  const points = o.points.filter((p) => p.trim()).slice(0, Math.min(4, fit));
  const slot = points.length ? r2(Math.max(1, (endAt - pointsStart) / points.length)) : 0;
  const cta = o.cta?.trim() || "Đặt mua ngay";

  const pointEls = points
    .map((p, i) => {
      const start = r2(pointsStart + i * slot);
      return `<div id="pt${i}" class="clip point" data-start="${start}" data-duration="${r2(Math.min(slot, endAt - start))}"><span id="pt${i}-in">${esc(p)}</span></div>`;
    })
    .join("\n      ");
  const pointTweens = points
    .map((_, i) => {
      const start = r2(pointsStart + i * slot);
      return `tl.fromTo("#pt${i}-in", { y: ${Math.round(40 * scale)}, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out" }, ${start});`;
    })
    .join("\n      ");

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { margin: 0; background: #000; }
      #root { position: relative; overflow: hidden; font-family: "Roboto", sans-serif; color: #fff; }
      #bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .shade-top { position: absolute; left: 0; right: 0; top: 0; height: 26%; background: linear-gradient(rgba(0,0,0,.55), transparent); }
      .shade-bottom { position: absolute; left: 0; right: 0; bottom: 0; height: 38%; background: linear-gradient(transparent, rgba(0,0,0,.65)); }
      #title { position: absolute; left: 6%; right: 6%; top: ${vertical ? "7%" : "8%"}; }
      #title-in { font-weight: 900; font-size: ${px(vertical ? 76 : 64)}; line-height: 1.08; text-shadow: 0 ${px(4)} ${px(24)} rgba(0,0,0,.5); }
      #price { position: absolute; left: 6%; bottom: ${vertical ? "9%" : "10%"}; }
      #price-in { display: inline-block; background: #d4ff3a; color: #111; font-weight: 900; font-size: ${px(58)}; padding: ${px(14)} ${px(28)}; border-radius: ${px(18)}; transform-origin: left center; }
      .point { position: absolute; left: 6%; right: 6%; bottom: ${vertical ? "20%" : "26%"}; }
      .point span { display: inline-block; background: rgba(0,0,0,.55); border-left: ${px(8)} solid #d4ff3a; font-weight: 700; font-size: ${px(46)}; line-height: 1.25; padding: ${px(16)} ${px(26)}; border-radius: ${px(12)}; }
      #end { position: absolute; inset: 0; }
      #end-in { position: absolute; inset: 0; background: rgba(8,8,10,.72); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${px(28)}; text-align: center; padding: 0 8%; }
      #end-name { font-weight: 900; font-size: ${px(70)}; line-height: 1.1; }
      #end-price { font-weight: 900; font-size: ${px(96)}; color: #d4ff3a; }
      #end-cta { background: #d4ff3a; color: #111; font-weight: 900; font-size: ${px(52)}; padding: ${px(20)} ${px(48)}; border-radius: ${px(999)}; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${d}" data-width="${w}" data-height="${h}" style="width:${w}px;height:${h}px">
      <video id="bg" class="clip" src="assets/bg.mp4" data-start="0" data-duration="${d}" data-track-index="0" muted playsinline></video>
      <div class="shade-top"></div>
      <div class="shade-bottom"></div>
      <div id="title" class="clip" data-start="0.2" data-duration="${r2(endAt - 0.2)}" data-track-index="1"><div id="title-in">${esc(o.name)}</div></div>
      ${o.price ? `<div id="price" class="clip" data-start="0.8" data-duration="${r2(endAt - 0.8)}" data-track-index="2"><span id="price-in">${esc(o.price)}</span></div>` : ""}
      ${pointEls}
      <div id="end" class="clip" data-start="${endAt}" data-duration="${r2(d - endAt)}" data-track-index="4">
        <div id="end-in">
          <div id="end-name">${esc(o.name)}</div>
          ${o.price ? `<div id="end-price">${esc(o.price)}</div>` : ""}
          <div id="end-cta">${esc(cta)}</div>
        </div>
      </div>
    </div>
    <script src="assets/gsap.min.js"></script>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#title-in", { y: ${Math.round(-40 * scale)}, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, 0.2);
      ${o.price ? `tl.fromTo("#price-in", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0.8);` : ""}
      ${pointTweens}
      tl.fromTo("#end-in", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" }, ${endAt});
      tl.fromTo("#end-cta", { scale: 0.8 }, { scale: 1, duration: 0.5, ease: "back.out(2.5)" }, ${r2(endAt + 0.25)});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}

export function hyperframesCmd(): { bin: string; prefix: string[] } {
  const bin = process.env.HYPERFRAMES_BIN;
  return bin ? { bin, prefix: [] } : { bin: "npx", prefix: ["-y", `hyperframes@${HYPERFRAMES_VERSION}`] };
}

// Dựng lớp chữ lên `video` → MP4 không tiếng ở `out`.
export async function renderSalesOverlay(
  video: string,
  overlay: SalesOverlay,
  aspect: string,
  duration: number,
  out: string,
  signal?: AbortSignal,
): Promise<void> {
  const { bin, prefix } = hyperframesCmd();
  // runCli chỉ truyền biến hệ thống: đường dẫn Chrome cho HyperFrames phải chuyển tường minh.
  const browser = process.env.HYPERFRAMES_BROWSER_PATH;
  await runCli({
    bin,
    ...(browser ? { env: { HYPERFRAMES_BROWSER_PATH: browser } } : {}),
    setup: async (dir) => {
      await mkdir(path.join(dir, "assets"), { recursive: true });
      await copyFile(video, path.join(dir, "assets", "bg.mp4"));
      await copyFile(GSAP_FILE, path.join(dir, "assets", "gsap.min.js"));
      await writeFile(path.join(dir, "index.html"), salesOverlayHtml(overlay, aspect, duration));
    },
    args: (dir) => [...prefix, "render", dir, "--quality", "standard", "--workers", "2", "--quiet", "--output", out],
    timeoutMs: 10 * 60_000,
    signal,
    collect: async () => undefined,
  }).catch((err) => {
    throw new EngineError("OVERLAY_FAILED", `HyperFrames: ${(err as Error).message.slice(0, 300)}`);
  });
}
