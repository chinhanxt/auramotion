import path from "node:path";
import type { User } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { putFile } from "@/lib/storage";
import { clampCut } from "@/server/services/smart-cut";
import { seed } from "../../prisma/seed";
import { resetDb } from "../helpers/db";

const SAMPLE_MP4 = path.resolve("tests/fixtures/sample.mp4");
process.env.REA_VIDEO_BIN = path.resolve("tests/fixtures/fake-rea-video.sh");

const current: { user: User | null } = { user: null };
const ai: { answer: string; images: string[] } = { answer: "", images: [] };

vi.mock("@/lib/auth", async () => {
  const { AppError } = await import("@/lib/errors");
  return {
    requireUser: async () => {
      if (!current.user) throw new AppError("UNAUTHORIZED", "Vui lòng đăng nhập");
      return current.user;
    },
  };
});

vi.mock("@/server/ai/gateway", async () => {
  const fs = await import("node:fs");
  return {
    aiText: async (input: { images?: string[]; validate?: (t: string) => unknown }) => {
      ai.images = input.images ?? [];
      // ảnh phải còn trên đĩa lúc AI xem
      for (const f of ai.images) if (!fs.existsSync(f)) throw new Error(`missing ${f}`);
      return { text: ai.answer, data: input.validate?.(ai.answer), provider: "agy", ms: 1 };
    },
  };
});

const { POST } = await import("@/app/api/ai/cut/route");

async function cut(body: unknown) {
  const res = await POST(new Request("http://localhost/api/ai/cut", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
}

let user: User;
let jobId: string;

describe("AI cắt video theo câu lệnh", () => {
  beforeEach(async () => {
    await resetDb();
    await seed();
    user = await db.user.create({ data: { email: "cut@test.local", name: "cut" } });
    current.user = user;
    const model = await db.aiModel.findFirstOrThrow({ where: { kind: "VIDEO" } });
    const job = await db.job.create({ data: { userId: user.id, modelId: model.id, kind: "VIDEO", prompt: "mèo nhảy", cost: 0 } });
    const url = await putFile(SAMPLE_MP4, `results/${user.id}/${job.id}/0.mp4`);
    await db.job.update({ where: { id: job.id }, data: { status: "SUCCEEDED", resultUrls: [url] } });
    jobId = job.id;
  });

  afterAll(async () => {
    await redis.quit();
    await db.$disconnect();
  });

  it("gửi lưới khung hình cho AI, trả điểm vào/ra đã kẹp trong thời lượng video", async () => {
    ai.answer = 'Đây: {"found": true, "start": 0.2, "end": 5, "reason": "mèo nhảy lên bàn"}';
    const res = await cut({ jobId, instruction: "lấy đoạn mèo nhảy" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ in: 0.2, out: 1, reason: "mèo nhảy lên bàn", provider: "agy" });
    expect(ai.images).toHaveLength(1);
  });

  it("AI không thấy đoạn khớp → 404 kèm lý do", async () => {
    ai.answer = '{"found": false, "reason": "không có con mèo"}';
    const res = await cut({ jobId, instruction: "lấy đoạn mèo" });
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe("không có con mèo");
  });

  it("không cắt được video của người khác", async () => {
    current.user = await db.user.create({ data: { email: "cut2@test.local", name: "x" } });
    const res = await cut({ jobId, instruction: "lấy đoạn mèo" });
    expect(res.body.error.code).toBe("VALIDATION");
    current.user = user;
  });

  it("clampCut: đảo ngược, quá ngắn, ngoài thời lượng", () => {
    expect(clampCut(4, 2, 5)).toEqual({ in: 2, out: 4 });
    expect(clampCut(3, 3.1, 5)).toEqual({ in: 2.8, out: 3.3 });
    expect(clampCut(-1, 9, 5)).toEqual({ in: 0, out: 5 });
    expect(clampCut(4.9, 5, 5)).toEqual({ in: 4.5, out: 5 });
    expect(clampCut(Number.NaN, 1, 5)).toBeNull();
  });
});
