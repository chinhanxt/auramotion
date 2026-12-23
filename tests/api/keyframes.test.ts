import path from "node:path";
import type { User } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { queues } from "@/lib/queue";
import { redis } from "@/lib/redis";
import { putFile } from "@/lib/storage";
import { getBalance } from "@/server/services/credit";
import { startFree } from "@/server/services/plan";
import { setSetting } from "@/server/services/settings";
import { seed } from "../../prisma/seed";
import { resetDb } from "../helpers/db";

const SAMPLE_PNG = path.resolve("tests/fixtures/sample.png");
const current: { user: User | null } = { user: null };

vi.mock("@/lib/auth", async () => {
  const { AppError } = await import("@/lib/errors");
  return {
    requireUser: async () => {
      if (!current.user) throw new AppError("UNAUTHORIZED", "Vui lòng đăng nhập");
      return current.user;
    },
  };
});

const keyframes = await import("@/app/api/jobs/keyframes/route");
const keyframesQuote = await import("@/app/api/jobs/keyframes/quote/route");
const jobs = await import("@/app/api/jobs/route");

async function call(handler: (req: Request) => Promise<Response>, body: unknown) {
  const res = await handler(new Request("http://localhost/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
}

let user: User;
let videoModelId: string;
let imageModelId: string;

describe("keyframes: 3 ảnh khởi đầu rồi chọn 1 ảnh làm khung đầu video", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    for (const q of Object.values(queues)) vi.spyOn(q, "add").mockResolvedValue({} as never);
    await resetDb();
    await seed();
    await setSetting("maintenance", false);
    user = await db.user.create({ data: { email: "kf@test.local", name: "kf" } });
    await startFree(user.id);
    current.user = user;
    videoModelId = (await db.aiModel.findFirstOrThrow({ where: { kind: "VIDEO", enabled: true }, orderBy: { sort: "asc" } })).id;
    imageModelId = (await db.aiModel.findFirstOrThrow({ where: { kind: "IMAGE", enabled: true }, orderBy: { sort: "asc" } })).id;
  });

  afterAll(async () => {
    await Promise.all(Object.values(queues).map((q) => q.close()));
    await redis.quit();
    await db.$disconnect();
  });

  it("tạo 3 job ảnh cùng nhóm, giữ Credit 3 ảnh, báo giá đúng; chọn ảnh xong thì video nhận ảnh làm khung đầu", async () => {
    const q = await call(keyframesQuote.POST, { aspectRatio: "9:16", imageModelId });
    expect(q.status).toBe(200);
    const image = await db.aiModel.findUniqueOrThrow({ where: { id: imageModelId } });
    expect(q.body.cost).toBe(Number(image.baseCost) * 3);

    const res = await call(keyframes.POST, { prompt: "Ly cà phê sữa đá", aspectRatio: "9:16", imageModelId, video: { modelId: videoModelId, durationSec: 5 } });
    expect(res.status).toBe(200);
    expect(res.body.jobs).toHaveLength(3);
    const rows = await db.job.findMany({ where: { userId: user.id } });
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.kind).toBe("IMAGE");
      expect(r.modelId).toBe(imageModelId);
      expect((r.params as { pickGroup?: string; imageCount?: number }).pickGroup).toBe(res.body.group);
      expect((r.params as { imageCount?: number }).imageCount).toBe(1);
    }
    // Mỗi ảnh một bố cục riêng.
    expect(rows.map((r) => (r.params as { keyframe?: number }).keyframe).sort()).toEqual([0, 1, 2]);
    expect((await getBalance(user.id)).held.toNumber()).toBe(q.body.cost);

    // Ảnh 2 xong → tạo video từ ảnh đó.
    const chosen = rows[1];
    const url = await putFile(SAMPLE_PNG, `results/${user.id}/${chosen.id}/0.png`);
    await db.job.update({ where: { id: chosen.id }, data: { status: "SUCCEEDED", resultUrls: [url] } });
    await db.job.updateMany({ where: { id: { in: [rows[0].id, rows[2].id] } }, data: { status: "SUCCEEDED" } });
    const video = await call(jobs.POST, { kind: "video", modelId: videoModelId, prompt: "Ly cà phê sữa đá", aspectRatio: "9:16", durationSec: 5, inputUrl: url });
    expect(video.status).toBe(200);
    expect(video.body.inputUrl).toBe(url);
  });

  it("không có model ảnh đã chọn thì tự chọn model ảnh đầu tiên hợp tỷ lệ", async () => {
    const res = await call(keyframes.POST, { prompt: "Đôi giày trắng", aspectRatio: "1:1", imageModelId: "no-such", video: { modelId: videoModelId } });
    expect(res.status).toBe(200);
    expect(res.body.jobs).toHaveLength(3);
  });

  it("Muse trước (mặc định): không chọn model thì dùng ảnh Muse dù model khác xếp trước; tắt thì theo thứ tự", async () => {
    const agy = await db.aiModel.findFirstOrThrow({ where: { provider: "AGY", kind: "IMAGE", enabled: true } });
    await db.aiModel.update({ where: { id: agy.id }, data: { sort: -1 } });
    const muse = await call(keyframes.POST, { prompt: "Đôi giày trắng", aspectRatio: "9:16", video: { modelId: videoModelId } });
    const first = await db.aiModel.findUniqueOrThrow({ where: { id: muse.body.jobs[0].modelId } });
    expect(first.provider).toBe("MUSE");
    await setSetting("image_routing", { museFirst: false, fallback: true, fallbackModelId: null });
    const ordered = await call(keyframesQuote.POST, { aspectRatio: "9:16" });
    expect(ordered.body.imageModelId).toBe(agy.id);
  });

  it("video không tạo được (thời lượng vượt gói) thì báo lỗi trước, không tạo ảnh", async () => {
    const res = await call(keyframes.POST, { prompt: "x", aspectRatio: "9:16", video: { modelId: videoModelId, durationSec: 10 } });
    expect(res.body.error?.code).toBe("PLAN_DURATION");
    expect(await db.job.count({ where: { userId: user.id } })).toBe(0);
  });
});
