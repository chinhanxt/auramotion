import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Job } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { storagePath } from "@/lib/storage";
import { buildAssembleSpec, runAssemble, type ClipFile } from "@/server/engines/assemble";
import { muxAudio, probeMedia } from "@/server/engines/media";
import { renderSalesOverlay } from "@/server/engines/overlay";
import { EngineError } from "@/server/engines/types";
import { generationParamsSchema } from "@/server/services/pricing";
import { getSetting } from "@/server/services/settings";

const MEDIA_PREFIX = "/media/";
const MUSIC_DIR = path.resolve("public/music");

type MusicTrack = { id: string; name: string; file: string };

// Lỗi dữ liệu đầu vào: chạy lại cũng không được, đánh FAILED với mã này.
export class InputError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

async function isFile(p: string): Promise<boolean> {
  return (await fs.stat(p).catch(() => null))?.isFile() ?? false;
}

// URL /media/... → đường dẫn trong STORAGE_DIR (storagePath chặn ../); `prefix` giới hạn thêm theo key.
async function mediaFile(url: string | undefined, code: string, prefix = ""): Promise<string> {
  const key = url?.startsWith(MEDIA_PREFIX) ? url.slice(MEDIA_PREFIX.length) : null;
  if (!key || !key.startsWith(prefix)) throw new InputError(code);
  let file: string;
  try {
    file = storagePath(key);
  } catch {
    throw new InputError(code);
  }
  if (!(await isFile(file))) throw new InputError(code);
  return file;
}

// Clip phải là job SUCCEEDED, chưa xóa, của chính user, và `index` phải có trong resultUrls.
async function clipFiles(job: Job, clips: { jobId: string; index?: number }[]): Promise<ClipFile[]> {
  const rows = await db.job.findMany({
    where: { id: { in: clips.map((c) => c.jobId) }, userId: job.userId, status: "SUCCEEDED", deletedAt: null },
    select: { id: true, kind: true, resultUrls: true },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const files: ClipFile[] = [];
  for (const clip of clips) {
    const row = byId.get(clip.jobId);
    if (!row || (row.kind !== "IMAGE" && row.kind !== "VIDEO")) throw new InputError("BAD_CLIP");
    const file = await mediaFile(row.resultUrls[clip.index ?? 0], "BAD_CLIP", `results/${job.userId}/`);
    files.push({ path: file, kind: row.kind === "IMAGE" ? "image" : "video" });
  }
  return files;
}

// Nhạc chỉ lấy từ setting music_tracks, file phải nằm trong public/music.
async function musicFile(musicId: string | undefined): Promise<string | null> {
  if (!musicId) return null;
  const tracks = await getSetting<MusicTrack[]>("music_tracks").catch(() => [] as MusicTrack[]);
  const track = Array.isArray(tracks) ? tracks.find((t) => t.id === musicId) : undefined;
  if (!track || typeof track.file !== "string") throw new InputError("VALIDATION");
  // /media/music/<tên>: nhạc admin tải lên (storage); /music/<tên>: nhạc có sẵn trong public/music.
  if (track.file.startsWith("/media/music/")) {
    const up = storagePath(track.file.slice("/media/".length));
    if (!(await isFile(up))) throw new InputError("VALIDATION");
    return up;
  }
  const file = path.resolve("public", track.file.replace(/^\/+/, ""));
  if (!file.startsWith(MUSIC_DIR + path.sep) || !(await isFile(file))) throw new InputError("VALIDATION");
  return file;
}

// Chạy ghép cho job ASSEMBLE (đã RUNNING), trả đường dẫn file mp4 trong os.tmpdir() (aura-out-*).
// Không gọi finishJob / failJob: job.ts lo phần đó (tránh import vòng job.ts ↔ assemble).
export async function runAssembleJob(job: Job, signal?: AbortSignal): Promise<string> {
  const out = path.join(os.tmpdir(), `aura-out-${randomUUID()}.mp4`);
  try {
    const parsed = generationParamsSchema.safeParse(job.params);
    if (!parsed.success || parsed.data.kind !== "assemble") throw new InputError("BAD_PARAMS");
    const p = parsed.data;
    const files = await clipFiles(job, p.clips);
    const music = await musicFile(p.musicId);
    const ref = p.voice?.refUrl ? await mediaFile(p.voice.refUrl, "BAD_INPUT", `uploads/${job.userId}/`) : null;
    const { output } = await runAssemble(buildAssembleSpec(p, files, music, ref, out), signal);
    if (path.resolve(output) !== out) await fs.rm(out, { force: true });
    if (!p.overlay) return output;
    // Phủ lớp chữ bán hàng (HyperFrames dựng hình không tiếng) rồi lấy lại tiếng của bản ghép.
    const info = await probeMedia(output);
    const silent = path.join(os.tmpdir(), `aura-ov-${randomUUID()}.mp4`);
    const final = path.join(os.tmpdir(), `aura-out-${randomUUID()}.mp4`);
    try {
      await renderSalesOverlay(output, p.overlay, p.aspect, info?.duration || 5, silent, signal);
      await muxAudio(silent, output, final);
      return final;
    } catch (err) {
      await fs.rm(final, { force: true });
      throw err;
    } finally {
      await fs.rm(silent, { force: true });
      await fs.rm(output, { force: true });
    }
  } catch (err) {
    await fs.rm(out, { force: true });
    throw err;
  }
}

export function assembleErrorCode(err: unknown): string {
  return err instanceof InputError || err instanceof EngineError || err instanceof AppError ? err.code : "INTERNAL";
}
