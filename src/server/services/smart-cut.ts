import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { storagePath } from "@/lib/storage";
import { aiText } from "@/server/ai/gateway";
import { probeMedia } from "@/server/engines/media";
import { withFrameSheet } from "@/server/engines/rea";

// Cắt video bằng câu lệnh: rea-video rút khung hình có mốc giây → AI (agy/codex xem được ảnh) chọn đoạn khớp câu lệnh
// → trả điểm vào/ra để trang ghép video điền vào clip (người dùng vẫn chỉnh tay được).

export const smartCutSchema = z.object({
  jobId: z.string().min(1),
  index: z.number().int().min(0).optional(),
  instruction: z.string().trim().min(2).max(300),
});
export type SmartCutInput = z.infer<typeof smartCutSchema>;
export type SmartCutResult = { in: number; out: number; reason: string; provider: string };

const MEDIA_PREFIX = "/media/";
const MAX_FRAMES = 32;
const MIN_CLIP_SEC = 0.5;

const SYSTEM = [
  "You are a precise video editor. You get contact sheets of ONE short AI-generated video:",
  "frames sampled in time order, each frame stamped with its time in seconds.",
  "Find the single continuous segment that best matches the user's request (written in Vietnamese).",
  'Answer ONLY with JSON: {"found": true, "start": <seconds>, "end": <seconds>, "reason": "<short Vietnamese reason>"}',
  'or {"found": false, "reason": "<short Vietnamese reason>"} when nothing in the video matches.',
  "Use the frame times to place start/end; start a little before the action begins and end a little after it finishes.",
].join("\n");

const answerSchema = z.union([
  z.object({ found: z.literal(true), start: z.coerce.number(), end: z.coerce.number(), reason: z.string().default("") }),
  z.object({ found: z.literal(false), reason: z.string().default("") }),
]);

export function cutPrompt(instruction: string, times: number[], duration: number): string {
  return [
    `Video duration: ${duration.toFixed(2)} s.`,
    `Frame times (s): ${times.map((t) => t.toFixed(2)).join(", ")}.`,
    `User request: "${instruction}"`,
  ].join("\n");
}

// Kẹp vào [0, duration], làm tròn 0.1s, bảo đảm đủ dài tối thiểu.
export function clampCut(start: number, end: number, duration: number): { in: number; out: number } | null {
  if (!Number.isFinite(start) || !Number.isFinite(end) || duration <= 0) return null;
  let a = Math.max(0, Math.min(start, duration));
  let b = Math.max(0, Math.min(end, duration));
  if (b < a) [a, b] = [b, a];
  if (b - a < MIN_CLIP_SEC) {
    const mid = (a + b) / 2;
    a = Math.max(0, mid - MIN_CLIP_SEC / 2);
    b = Math.min(duration, a + MIN_CLIP_SEC);
    a = Math.max(0, b - MIN_CLIP_SEC);
  }
  const r = (x: number) => Math.round(x * 10) / 10;
  return { in: r(a), out: r(b) };
}

export async function smartCut(userId: string, input: SmartCutInput): Promise<SmartCutResult> {
  const p = smartCutSchema.parse(input);
  const job = await db.job.findFirst({ where: { id: p.jobId, userId, deletedAt: null, status: "SUCCEEDED", kind: "VIDEO" } });
  const url = job?.resultUrls[p.index ?? 0];
  if (!job || !url || !url.startsWith(MEDIA_PREFIX)) throw new AppError("VALIDATION", "Chỉ cắt được video AI đã tạo xong");
  const file = storagePath(url.slice(MEDIA_PREFIX.length));
  const info = await probeMedia(file);
  if (!info?.hasVideo || info.duration <= 0) throw new AppError("VALIDATION", "Không đọc được video");

  // Clip AI ngắn: lấy ~MAX_FRAMES khung đều nhau, tối thiểu 0.25s một khung.
  const every = Math.max(0.25, Math.round((info.duration / MAX_FRAMES) * 100) / 100);
  return withFrameSheet(file, { every, max: MAX_FRAMES }, async (sheet) => {
    let res;
    try {
      res = await aiText({
        system: SYSTEM,
        prompt: cutPrompt(p.instruction, sheet.times, info.duration),
        images: sheet.tiles,
        role: "writer",
        validate: (text) => {
          const m = text.match(/\{[\s\S]*\}/);
          return answerSchema.parse(JSON.parse(m ? m[0] : text));
        },
      });
    } catch (err) {
      console.error(`[ai/cut] ${(err as Error).message ?? err}`);
      throw new AppError("ENGINE", "AI chưa xem được video, vui lòng thử lại");
    }
    const ans = res.data as z.infer<typeof answerSchema>;
    if (!ans.found) throw new AppError("NOT_FOUND", ans.reason || "Không thấy đoạn nào khớp câu lệnh");
    const cut = clampCut(ans.start, ans.end, info.duration);
    if (!cut) throw new AppError("NOT_FOUND", "AI trả mốc giờ không hợp lệ");
    return { ...cut, reason: ans.reason, provider: res.provider };
  });
}
