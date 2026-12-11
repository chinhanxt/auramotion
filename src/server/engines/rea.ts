import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { runCli } from "@/server/engines/cli";
import { EngineError } from "@/server/engines/types";

// rea-video (https://github.com/JuneYaooo/rea-video): rút khung hình theo mốc giờ, bóc tách video mẫu thành từng cảnh.
// Cài: tools/rea/install.sh (venv riêng), app gọi qua REA_VIDEO_BIN.
export function reaBin(): string {
  return process.env.REA_VIDEO_BIN || "rea-video";
}

export type FrameSheet = { tiles: string[]; times: number[] };

// Lưới khung hình có in mốc giây (`rea-video tiles`), ghi vào `dir`. Dùng trong `use` khi các file còn tồn tại.
export async function withFrameSheet<T>(
  video: string,
  opts: { every: number; max: number; cols?: number; cell?: number; signal?: AbortSignal },
  use: (sheet: FrameSheet) => Promise<T>,
): Promise<T> {
  const { result } = await runCli<T>({
    bin: reaBin(),
    args: (dir) => [
      "tiles",
      video,
      "--every",
      String(opts.every),
      "--max",
      String(opts.max),
      "--cols",
      String(opts.cols ?? 6),
      "--cell",
      String(opts.cell ?? 256),
      "--out",
      `${dir}/sheet.jpg`,
    ],
    timeoutMs: 90_000,
    signal: opts.signal,
    collect: async (_dir, stdout) => {
      const line = stdout.trim().split("\n").reverse().find((l) => l.trim().startsWith("{"));
      let sheet: FrameSheet;
      try {
        sheet = JSON.parse(line ?? "") as FrameSheet;
      } catch {
        throw new EngineError("REA_FAILED", `rea-video tiles không trả JSON: ${stdout.slice(0, 200)}`);
      }
      if (!Array.isArray(sheet.tiles) || sheet.tiles.length === 0 || !Array.isArray(sheet.times)) {
        throw new EngineError("REA_FAILED", "rea-video không rút được khung hình");
      }
      return use(sheet);
    },
  });
  return result;
}

export type RefShot = { index: number; start: number; end: number; image?: string };

// Bóc tách video mẫu thành từng cảnh (`rea-video decompose`, không VLM / tách tiếng / nhận chữ cho nhanh).
// `image`: 4 khung có mốc giờ của cảnh (shots/shot_NNN.jpg). Dùng trong `use` khi các file còn tồn tại.
export async function withDecompose<T>(video: string, use: (shots: RefShot[]) => Promise<T>, signal?: AbortSignal): Promise<T> {
  const { result } = await runCli<T>({
    bin: reaBin(),
    args: (dir) => [
      "decompose",
      video,
      ...["--no-vlm", "--no-stems", "--no-asr", "--no-ocr", "--no-packaging", "--no-moments", "--no-speakers"],
      ...["--lang", "en", "--out", `${dir}/out`],
    ],
    timeoutMs: 6 * 60_000,
    signal,
    collect: async (dir) => {
      const out = path.join(dir, "out");
      let raw: { shots?: { index?: number; start?: number; end?: number }[] };
      try {
        raw = JSON.parse(await readFile(path.join(out, "breakdown.json"), "utf8"));
      } catch {
        throw new EngineError("REA_FAILED", "rea-video không bóc tách được video mẫu");
      }
      const shots: RefShot[] = [];
      for (const [i, s] of (raw.shots ?? []).entries()) {
        const index = Number(s.index ?? i + 1);
        const start = Number(s.start);
        const end = Number(s.end);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
        const image = path.join(out, "shots", `shot_${String(index).padStart(3, "0")}.jpg`);
        shots.push({ index, start, end, ...((await stat(image).catch(() => null))?.isFile() ? { image } : {}) });
      }
      if (shots.length === 0) throw new EngineError("REA_FAILED", "Video mẫu không có cảnh nào");
      return use(shots);
    },
  });
  return result;
}
