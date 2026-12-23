import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { ALL_QUEUE_NAMES, anyQueue, type AnyQueueName } from "@/lib/queue";
import { redis } from "@/lib/redis";
import { aiText, extractJson, getCooldowns, getGatewayHealth, getGatewaySetting, type GatewayDeps } from "@/server/ai/gateway";
import { getAiRoles, saveAiRoles, type ChainStep } from "@/server/ai/roles";
import { renderTemplate } from "@/server/ai/template";
import { getMuse } from "@/server/engines";
import { clearVideoBlocked, getVideoBlocked, setVideoBlocked } from "@/server/engines/muse-block";
import { getScheduler } from "@/server/engines/muse-scheduler";
import { EngineError } from "@/server/engines/types";
import { gatewaySettingSchema } from "@/server/services/admin";
import { createJob } from "@/server/services/job";
import { setSetting } from "@/server/services/settings";

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

function isNotFound(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025";
}

async function mapDbErrors<T>(fn: () => Promise<T>, what: string): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isUniqueViolation(err)) throw new AppError("CONFLICT", `${what} đã tồn tại`);
    if (isNotFound(err)) throw new AppError("NOT_FOUND", `Không tìm thấy ${what.toLowerCase()}`);
    throw err;
  }
}

// ---------- Skill ----------

const skillFields = {
  slug: z.string().trim().regex(/^[a-z0-9-]{2,60}$/, { message: "Slug chỉ gồm chữ thường, số, dấu gạch ngang" }),
  name: z.string().trim().min(1, { message: "Vui lòng nhập tên" }).max(100),
  kind: z.enum(["IMAGE", "VIDEO", "STORY", "SCRIPT"]),
  description: z.string().trim().max(500),
  instructions: z.string().trim().min(1, { message: "Vui lòng nhập hướng dẫn" }).max(20000),
  template: z.string().trim().min(1, { message: "Vui lòng nhập template" }).max(10000),
  minPlanRank: z.coerce.number().int().min(0).max(2),
  enabled: z.boolean(),
  sort: z.coerce.number().int(),
};

export const skillCreateSchema = z.object({
  ...skillFields,
  description: skillFields.description.default(""),
  minPlanRank: skillFields.minPlanRank.default(0),
  enabled: skillFields.enabled.default(true),
  sort: skillFields.sort.default(0),
});
export const skillUpdateSchema = z.object(skillFields).partial();

export function listSkills() {
  return db.promptSkill.findMany({ orderBy: [{ kind: "asc" }, { sort: "asc" }, { name: "asc" }] });
}

export function createSkill(input: unknown) {
  const data = skillCreateSchema.parse(input);
  return mapDbErrors(() => db.promptSkill.create({ data }), "Skill");
}

export function updateSkill(id: string, input: unknown) {
  const data = skillUpdateSchema.parse(input);
  return mapDbErrors(() => db.promptSkill.update({ where: { id }, data }), "Skill");
}

// Story cũ trỏ tới skill đã xóa thì lập kịch bản bằng hướng dẫn mặc định.
export async function deleteSkill(id: string): Promise<{ deleted: boolean }> {
  await mapDbErrors(() => db.promptSkill.delete({ where: { id } }), "Skill");
  return { deleted: true };
}

export const skillTestSchema = z.object({
  idea: z.string().trim().min(1, { message: "Hãy nhập ý tưởng" }).max(2000),
  provider: z.enum(["agy", "codex", "muse"]).optional(),
});

export async function testSkill(id: string, input: unknown, deps: GatewayDeps = {}) {
  const { idea, provider } = skillTestSchema.parse(input);
  const skill = await db.promptSkill.findUnique({ where: { id } });
  if (!skill) throw new AppError("NOT_FOUND", "Không tìm thấy skill");
  const prompt = renderTemplate(skill.template, { idea, aspect: "9:16", duration: 5, shots: 3 });
  try {
    const res = await aiText({ prompt, system: skill.instructions, provider }, deps);
    return { text: res.text, data: extractJson(res.text) ?? null, provider: res.provider, ms: res.ms, prompt };
  } catch (err) {
    if (err instanceof EngineError) throw new AppError("ENGINE", `AI chưa trả lời được: ${err.message.slice(0, 300)}`);
    throw err;
  }
}

// ---------- Bìa preset ----------

// Tạo 1 job ảnh Muse làm bìa preset: Admin chịu, không trừ Credit; xong thì preset.cover = ảnh.
export async function createPresetCover(adminId: string, presetId: string) {
  const preset = await db.preset.findUnique({ where: { id: presetId } });
  if (!preset) throw new AppError("NOT_FOUND", "Không tìm thấy preset");
  const model = await db.aiModel.findFirst({
    where: { kind: "IMAGE", provider: "MUSE", enabled: true },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
  });
  if (!model) throw new AppError("NOT_FOUND", "Chưa có engine ảnh Muse nào đang bật");
  const ratios = ((model.options ?? {}) as { aspectRatios?: string[] }).aspectRatios ?? [];
  const aspectRatio = ratios.includes("4:5") ? "4:5" : ratios.includes("1:1") ? "1:1" : (ratios[0] ?? "1:1");
  const subject =
    preset.kind === "CAMERA"
      ? `a cinematic still that clearly suggests this camera move: ${preset.promptSuffix}`
      : `an iconic cover image in this style: ${preset.promptSuffix}`;
  const prompt = `${subject}. ${preset.description}. Simple striking composition, rich colour, no text, no letters, no logos, no watermark.`.slice(0, 2000);
  const job = await createJob(
    adminId,
    { kind: "image", modelId: model.id, prompt, aspectRatio, imageCount: 1 },
    { free: true, extraParams: { coverPresetId: preset.id } },
  );
  return { job };
}

// ---------- Job nổi bật ----------

export const featuredSchema = z.object({ featured: z.boolean({ message: "featured phải là true/false" }) });

export async function setJobFeatured(id: string, input: unknown) {
  const { featured } = featuredSchema.parse(input);
  return mapDbErrors(() => db.job.update({ where: { id }, data: { featured } }), "Tác vụ");
}

// ---------- AI Gateway ----------

export async function getGatewayAdmin() {
  const [setting, health, cooldowns] = await Promise.all([getGatewaySetting(), getGatewayHealth(), getCooldowns()]);
  // cooldowns (dạng cũ theo provider): số giây nghỉ lâu nhất trong các model của provider; `cooldownsByModel` đầy đủ.
  const byProvider: Record<string, number> = {};
  for (const [id, ttl] of Object.entries(cooldowns)) {
    const p = id.split(":")[0];
    byProvider[p] = Math.max(byProvider[p] ?? 0, ttl);
  }
  return { setting, health, cooldowns: byProvider, cooldownsByModel: cooldowns };
}

// API cũ (order + model theo provider): đổi sang chuỗi writer của ai_roles, giữ model / effort đã có của từng provider.
export async function putGatewayAdmin(input: unknown) {
  const setting = gatewaySettingSchema.parse(input);
  await setSetting("ai_gateway", setting);
  const roles = await getAiRoles();
  const model = { agy: setting.agyModel, codex: setting.codexModel, muse: setting.museModel };
  const chain = setting.order.map((provider): ChainStep => {
    const own = roles.writer.chain.find((s) => s.provider === provider) ?? { provider };
    return { ...own, ...(model[provider] ? { model: model[provider] } : {}) };
  });
  await saveAiRoles({ ...roles, writer: { ...roles.writer, chain, timeoutSec: setting.timeoutSec } });
  return getGatewayAdmin();
}

export const gatewayTestSchema = z.object({
  prompt: z.string().trim().min(1, { message: "Hãy nhập nội dung thử" }).max(4000),
  provider: z.enum(["agy", "codex", "muse"]).optional(),
});

// Chạy thử 1 câu qua gateway (provider chọn trước, lỗi thì thử provider kế theo `order`).
export async function testGateway(input: unknown, deps: GatewayDeps = {}) {
  const { prompt, provider } = gatewayTestSchema.parse(input);
  try {
    const res = await aiText({ prompt, provider }, deps);
    return { text: res.text, provider: res.provider, ms: res.ms };
  } catch (err) {
    if (err instanceof EngineError) throw new AppError("ENGINE", `AI chưa trả lời được: ${err.message.slice(0, 300)}`);
    throw err;
  }
}

// ---------- Tổng quan (dashboard) ----------

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Số liệu nhanh cho dashboard: tổng người dùng, job hôm nay (giờ VN) theo trạng thái, job lỗi gần nhất.
export async function getOpsSnapshot(now: Date = new Date()) {
  const local = now.getTime() + VN_OFFSET_MS;
  const today = new Date(local - (local % DAY_MS) - VN_OFFSET_MS);
  const [users, byStatus, recentFailed] = await Promise.all([
    db.user.count(),
    db.job.groupBy({ by: ["status"], where: { createdAt: { gte: today, lte: now } }, _count: { _all: true } }),
    db.job.findMany({
      where: { status: "FAILED" },
      orderBy: [{ finishedAt: "desc" }, { createdAt: "desc" }],
      take: 6,
      select: { id: true, kind: true, prompt: true, error: true, createdAt: true, finishedAt: true, user: { select: { email: true } }, model: { select: { name: true, displayName: true } } },
    }),
  ]);
  const count = (s: string) => byStatus.find((r) => r.status === s)?._count._all ?? 0;
  const succeeded = count("SUCCEEDED");
  const failed = count("FAILED");
  const done = succeeded + failed;
  return {
    users,
    jobsToday: byStatus.reduce((sum, r) => sum + r._count._all, 0),
    succeededToday: succeeded,
    failedToday: failed,
    activeNow: count("PENDING") + count("RUNNING"),
    successRate: done ? Math.round((succeeded / done) * 1000) / 10 : null,
    recentFailed,
  };
}

// ---------- Hàng đợi ----------

const COUNT_TYPES = ["waiting", "active", "delayed", "failed", "completed", "prioritized"] as const;

export async function getQueuesAdmin() {
  const queues = await Promise.all(
    ALL_QUEUE_NAMES.map(async (name) => {
      const q = anyQueue(name);
      const [counts, paused] = await Promise.all([q.getJobCounts(...COUNT_TYPES), q.isPaused()]);
      return { name, paused, counts };
    }),
  );
  const [running, slots] = await Promise.all([
    db.job.findMany({
      where: { status: "RUNNING" },
      orderBy: { startedAt: "asc" },
      take: 100,
      select: {
        id: true,
        kind: true,
        userId: true,
        storyId: true,
        shotIndex: true,
        progress: true,
        startedAt: true,
        museTaskId: true,
        model: { select: { name: true, displayName: true, provider: true } },
        user: { select: { email: true } },
      },
    }),
    getScheduler().counts(),
  ]);
  return { queues, running, museSlots: slots };
}

export const queueNameSchema = z.enum(ALL_QUEUE_NAMES, { message: "Hàng đợi không tồn tại" });

export async function setQueuePaused(name: string, action: string) {
  const queue = anyQueue(queueNameSchema.parse(name) as AnyQueueName);
  if (action === "pause") await queue.pause();
  else if (action === "resume") await queue.resume();
  else throw new AppError("VALIDATION", "Thao tác chỉ gồm pause, resume");
  return { name, paused: await queue.isPaused() };
}

// ---------- muse2api (proxy /admin/*) ----------

async function muse<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  try {
    return await getMuse().admin<T>(method, path, body);
  } catch (err) {
    if (err instanceof EngineError) {
      if (err.code === "MUSE_NOT_FOUND") throw new AppError("NOT_FOUND", "muse2api không tìm thấy tài khoản");
      if (err.code === "MUSE_REJECTED") throw new AppError("VALIDATION", err.message.slice(0, 300));
      throw new AppError("ENGINE", err.message.slice(0, 300));
    }
    throw err;
  }
}

const accountId = z.string().regex(/^[\w.-]{1,100}$/, { message: "Mã tài khoản không hợp lệ" });

// Cookie: dict, chuỗi "Cookie", hoặc danh sách cookie xuất từ trình duyệt; hoặc nhiều tài khoản { accounts: [...] }.
const cookies = z.union([z.record(z.string(), z.string()), z.string().min(1).max(100_000), z.array(z.record(z.string(), z.unknown())).min(1).max(500)]);
const accountCreate = z.object({ label: z.string().trim().max(100).default(""), cookies, enabled: z.boolean().optional() });
export const museImportSchema = z.union([z.object({ accounts: z.array(accountCreate).min(1).max(50) }), accountCreate]);
// kinds: loại việc tài khoản nhận ("image" | "video" | "chat"); [] = mọi loại.
export const museAccountPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    label: z.string().trim().max(100).optional(),
    kinds: z
      .array(z.enum(["image", "video", "chat"], { message: "Loại việc chỉ gồm image, video, chat" }))
      .max(3)
      .transform((k) => [...new Set(k)])
      .optional(),
  })
  .refine((v) => v.enabled !== undefined || v.label !== undefined || v.kinds !== undefined, { message: "Không có gì để sửa" });

export function listMuseAccounts() {
  return muse<{ data: unknown[] }>("GET", "/admin/accounts");
}

export async function importMuseAccounts(input: unknown) {
  const body = museImportSchema.parse(input);
  const res = "accounts" in body ? await muse("POST", "/admin/accounts/import", body) : await muse("POST", "/admin/accounts", body);
  // Có cookie mới: cho video thử lại.
  await clearVideoBlocked();
  return res;
}

export function updateMuseAccount(id: string, input: unknown) {
  return muse("PATCH", `/admin/accounts/${encodeURIComponent(accountId.parse(id))}`, museAccountPatchSchema.parse(input));
}

export function deleteMuseAccount(id: string) {
  return muse("DELETE", `/admin/accounts/${encodeURIComponent(accountId.parse(id))}`);
}

export async function renewMuseAccount(id: string) {
  const res = await muse("POST", `/admin/accounts/${encodeURIComponent(accountId.parse(id))}/renew`);
  await clearVideoBlocked();
  return res;
}

// ---------- Cookie Muse: cập nhật từng tài khoản + tự nạp từ thư mục tải về ----------

const SESSION_COOKIES = ["hatch_sess", "hatch_native_auth_device"];
type MuseCookies = { cookies: Record<string, string>; cookie_expires: Record<string, number> };

// Cookie dán vào / xuất từ trình duyệt (danh sách EditThisCookie, dict, chuỗi "Cookie") → dict + hạn (giây epoch).
export function normalizeMuseCookies(value: unknown): MuseCookies {
  const parsed = cookies.parse(value);
  const out: MuseCookies = { cookies: {}, cookie_expires: {} };
  if (typeof parsed === "string") {
    for (const part of parsed.replace(/^cookie:\s*/i, "").split(";")) {
      const i = part.indexOf("=");
      if (i > 0) out.cookies[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
  } else if (Array.isArray(parsed)) {
    for (const c of parsed) {
      const name = typeof c.name === "string" ? c.name : "";
      if (!name) continue;
      out.cookies[name] = String(c.value ?? "");
      const exp = Number(c.expirationDate ?? c.expires);
      if (Number.isFinite(exp) && exp > 0) out.cookie_expires[name] = Math.floor(exp);
    }
  } else {
    Object.assign(out.cookies, parsed);
  }
  for (const k of Object.keys(out.cookies)) if (!out.cookies[k]) delete out.cookies[k];
  for (const k of Object.keys(out.cookie_expires)) if (!(k in out.cookies)) delete out.cookie_expires[k];
  const missing = SESSION_COOKIES.filter((k) => !out.cookies[k]);
  if (missing.length) throw new AppError("VALIDATION", `Thiếu cookie phiên: ${missing.join(", ")}`);
  return out;
}

// Thay cookie của 1 tài khoản rồi làm mới phiên ngay để biết Muse có nhận không.
export async function updateMuseCookies(id: string, input: unknown) {
  const body = normalizeMuseCookies(z.object({ cookies }).parse(input).cookies);
  const url = `/admin/accounts/${encodeURIComponent(accountId.parse(id))}`;
  await muse("PATCH", url, body);
  const renewed = await muse<{ ok?: boolean; error?: string }>("POST", `${url}/renew`);
  if (renewed.ok === false && renewed.error) throw new AppError("VALIDATION", `Muse từ chối cookie: ${renewed.error}`.slice(0, 300));
  await clearVideoBlocked();
  return { updated: true, renewed: renewed.ok !== false };
}

type MuseAccountLite = { id: string; label?: string; cookies?: Record<string, string> };

// muse2api che giá trị cookie khi liệt kê (4 ký tự đầu + "..." + 4 ký tự cuối).
function maskCookie(v: string): string {
  return v.length <= 8 ? "***" : `${v.slice(0, 4)}...${v.slice(-4)}`;
}

// Tài khoản nhận cookie: khớp cookie thiết bị / phiên; chưa có tài khoản → null (tạo mới); 1 tài khoản → nó; còn lại → undefined.
export function pickMuseAccount(accounts: MuseAccountLite[], c: Record<string, string>): MuseAccountLite | null | undefined {
  for (const name of SESSION_COOKIES) {
    const hit = accounts.find((a) => c[name] && a.cookies?.[name] === maskCookie(c[name]));
    if (hit) return hit;
  }
  if (accounts.length === 0) return null;
  return accounts.length === 1 ? accounts[0] : undefined;
}

export type MuseCookieImport = { at: string; file: string; account: string | null; ok: boolean; message: string };
const COOKIE_FILE = /^cookies-muse\.ai.*\.json$/i;

function cookieImportKey(name: string): string {
  return `${process.env.NODE_ENV === "test" ? "am:test:" : "am:"}muse:cookieImport:${name}`;
}

export function museCookieDir(): string {
  return process.env.MUSE_COOKIE_DIR || path.join(os.homedir(), "Downloads");
}

export async function getMuseCookieImport(): Promise<MuseCookieImport | null> {
  const raw = await redis.get(cookieImportKey("last")).catch(() => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MuseCookieImport;
  } catch {
    return null;
  }
}

// Cron: file cookies-muse.ai-*.json mới nhất trong thư mục tải về (chưa nạp) → nạp vào tài khoản khớp.
export async function importMuseCookieFiles(): Promise<number> {
  const dir = museCookieDir();
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const files = await Promise.all(
    names.filter((n) => COOKIE_FILE.test(n)).map(async (n) => ({ n, m: (await fs.stat(path.join(dir, n)).catch(() => null))?.mtimeMs ?? 0 })),
  );
  const newest = files.sort((a, b) => b.m - a.m)[0];
  if (!newest || !newest.m) return 0;
  const stamp = `${newest.n}:${Math.round(newest.m)}`;
  if ((await redis.get(cookieImportKey("seen")).catch(() => null)) === stamp) return 0;
  await redis.set(cookieImportKey("seen"), stamp);

  const result: MuseCookieImport = { at: new Date().toISOString(), file: newest.n, account: null, ok: false, message: "" };
  try {
    const raw = JSON.parse(await fs.readFile(path.join(dir, newest.n), "utf8")) as unknown;
    const { cookies: c } = normalizeMuseCookies(raw);
    const list = (await muse<{ data?: MuseAccountLite[] }>("GET", "/admin/accounts")).data ?? [];
    const target = pickMuseAccount(list, c);
    if (target === undefined) throw new AppError("VALIDATION", "Có nhiều tài khoản và không khớp cookie thiết bị: nạp tay ở nút Cập nhật cookie");
    if (target === null) {
      await importMuseAccounts({ label: "Muse", cookies: raw });
      result.message = "Đã thêm tài khoản mới";
    } else {
      await updateMuseCookies(target.id, { cookies: raw });
      result.account = target.label || target.id;
      result.message = "Đã nạp cookie và làm mới phiên";
    }
    result.ok = true;
  } catch (err) {
    result.message = (err instanceof Error ? err.message : String(err)).slice(0, 300);
  }
  await redis.set(cookieImportKey("last"), JSON.stringify(result));
  console.log(`[muse] tự nạp ${newest.n}: ${result.message}`);
  return 1;
}

export function museAccountQuota(id: string, refresh: boolean) {
  return muse("GET", `/admin/accounts/${encodeURIComponent(accountId.parse(id))}/quota${refresh ? "?refresh=true" : ""}`);
}

// Nước mà Muse đang thấy muse2api (video_country trống = không kiểm tra).
export type MuseEgress = { proxied: boolean; country: string | null; video_country: string | null; video_ok: boolean };
const REFUSED_RETRY_MS = 30 * 60_000;

// Khóa / mở video theo đường ra: VPN mất thì khóa trước khi người dùng tốn thời gian chờ, có lại thì tự mở.
// Muse tự từ chối dù đường ra đúng nước: cho thử lại sau 30 phút.
async function applyEgress(egress: MuseEgress | undefined): Promise<boolean> {
  if (!egress?.video_country) return false;
  const block = await getVideoBlocked();
  if (!egress.video_ok) {
    if (block) return false;
    const now = egress.country ? `Muse đang thấy máy chủ ở ${egress.country}` : "Đường ra riêng cho Muse đang mất kết nối";
    await setVideoBlocked(`${now}, video cần ${egress.video_country}. Tự mở lại khi có đường ra.`, { egress: true });
    return true;
  }
  if (!block || block.limit || (!block.egress && Date.now() - Date.parse(block.at) < REFUSED_RETRY_MS)) return false;
  await clearVideoBlocked();
  return true;
}

// Cron.
export async function syncMuseEgress(): Promise<number> {
  const status = await muse<{ egress?: MuseEgress }>("GET", "/admin/status").catch(() => null);
  return (await applyEgress(status?.egress)) ? 1 : 0;
}

export async function getMuseStatus() {
  const status = await muse<Record<string, unknown> & { egress?: MuseEgress }>("GET", "/admin/status").catch((err: Error) => ({
    error: err.message,
    egress: undefined,
  }));
  await applyEgress(status.egress);
  const [ready, tasks, videoBlocked, slots, cookieImport] = await Promise.all([
    muse<Record<string, unknown>>("GET", "/readyz").catch((err: Error) => ({ ready: false, error: err.message })),
    muse<{ data?: { status?: string }[] }>("GET", "/admin/tasks?limit=100").catch(() => ({ data: [] })),
    getVideoBlocked(),
    getScheduler().counts(),
    getMuseCookieImport(),
  ]);
  const active = (tasks.data ?? []).filter((t) => t.status === "queued" || t.status === "running");
  return { status, ready, tasks: active, videoBlocked, slots, cookieImport };
}

export async function clearMuseVideoBlock() {
  await clearVideoBlocked();
  return { videoBlocked: null };
}
