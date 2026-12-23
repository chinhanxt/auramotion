import { db } from "../src/lib/db";
import { redis } from "../src/lib/redis";
import { DEFAULT_AI_ROLES, saveAiRoles } from "../src/server/ai/roles";
import { getSetting, setSetting } from "../src/server/services/settings";

// Chỉ dùng Muse: viết prompt, kịch bản, xem ảnh, tạo ảnh và video. Google / OpenAI vẫn còn trong code, bật lại ở
// admin (Model, AI & Model, Cài đặt). Dùng: npm run muse-only
async function main(): Promise<void> {
  const muse = { chain: [{ provider: "muse" as const }], strategy: "fallback" as const };
  await saveAiRoles({
    ...DEFAULT_AI_ROLES,
    writer: { ...muse, timeoutSec: 180 },
    story: { ...muse, timeoutSec: 300 },
    router: { ...muse, timeoutSec: 60 },
    // Viết trước khi đang gõ tốn lượt Muse.
    prewrite: false,
  });
  await setSetting("image_routing", { museFirst: true, fallback: false, fallbackModelId: null });
  await setSetting("story", { ...(await getSetting<Record<string, unknown>>("story").catch(() => ({}))), planner: "muse" });
  // 3 ảnh khởi đầu vẽ cùng lúc.
  await setSetting("muse_slots", { ...(await getSetting<Record<string, unknown>>("muse_slots").catch(() => ({}))), chat: 2, image: 3 });
  const off = await db.aiModel.updateMany({ where: { provider: { in: ["AGY", "CODEX"] }, enabled: true }, data: { enabled: false } });
  const stories = await db.story.updateMany({ where: { status: "PLANNING", planner: { not: "muse" } }, data: { planner: "muse" } });
  console.log(`Chỉ dùng Muse: tắt ${off.count} model ảnh khác, ${stories.count} kịch bản đang chờ chuyển sang Muse`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
    redis.disconnect();
  });
