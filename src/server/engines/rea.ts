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
