import { Queue, Worker } from "bullmq";
import { redis } from "@/lib/redis";
import { importMuseCookieFiles, syncMuseEgress } from "@/server/services/admin-ops";
import { cleanupExpiredResults, sweepStuckJobs } from "@/server/services/job";
import { expireSubscriptions, runMonthlyGrants, sendRenewalReminders } from "@/server/services/plan";
import { sweepStories } from "@/server/services/story";

const CRON_QUEUE = "cron";
const TZ = "Asia/Ho_Chi_Minh";

type Task = { name: string; run: (now: Date) => Promise<number> };

const TASKS: Record<string, Task[]> = {
  // Mở máy: app sẵn sàng trước VPN khoảng nửa phút, có đường ra là phải mở lại video ngay.
  "every-30-sec": [{ name: "syncMuseEgress", run: syncMuseEgress }],
  "every-5-min": [
    { name: "sweepStuckJobs", run: sweepStuckJobs },
    { name: "sweepStories", run: sweepStories },
    { name: "runMonthlyGrants", run: runMonthlyGrants },
    { name: "expireSubscriptions", run: expireSubscriptions },
    { name: "importMuseCookieFiles", run: importMuseCookieFiles },
  ],
  daily: [
    { name: "sendRenewalReminders", run: sendRenewalReminders },
    { name: "cleanupExpiredResults", run: cleanupExpiredResults },
  ],
};

async function runTasks(group: string): Promise<void> {
  const now = new Date();
  for (const task of TASKS[group] ?? []) {
    try {
      const n = await task.run(now);
      if (n > 0) console.log(`[cron] ${task.name}: ${n}`);
    } catch (err) {
      console.error(`[cron] ${task.name} lỗi`, err);
    }
  }
}

// Lập lịch lại từ giờ hiện tại: lịch cũ có thể hẹn quá xa khi đồng hồ máy vừa nhảy lùi
// (máy chạy cả Windows ghi RTC theo giờ địa phương → lúc bật máy nhanh 7 tiếng tới khi NTP đồng bộ).
async function schedule(queue: Queue): Promise<void> {
  await queue.removeJobScheduler("every-30-sec");
  await queue.removeJobScheduler("every-5-min");
  await queue.removeJobScheduler("daily");
  await queue.upsertJobScheduler("every-30-sec", { every: 30_000 }, { name: "every-30-sec", opts: { removeOnComplete: true, removeOnFail: 20 } });
  await queue.upsertJobScheduler("every-5-min", { every: 5 * 60_000 }, { name: "every-5-min" });
  await queue.upsertJobScheduler("daily", { pattern: "0 3 * * *", tz: TZ }, { name: "daily" });
}

export async function startCron(): Promise<{ close: () => Promise<void> }> {
  const queue = new Queue(CRON_QUEUE, { connection: redis });
  await schedule(queue);
  const worker = new Worker(CRON_QUEUE, (job) => runTasks(job.name), { connection: redis, concurrency: 1 });
  worker.on("error", (err) => console.error("[cron] worker lỗi", err));
  // Đồng hồ nhảy quá 1 phút so với thời gian trôi thật → lập lịch lại.
  let wall = Date.now();
  let mono = performance.now();
  const clock = setInterval(() => {
    const drift = Date.now() - wall - (performance.now() - mono);
    wall = Date.now();
    mono = performance.now();
    if (Math.abs(drift) > 60_000) {
      console.log(`[cron] đồng hồ nhảy ${Math.round(drift / 1000)}s, lập lịch lại`);
      schedule(queue).catch((err) => console.error("[cron] lập lịch lại lỗi", err));
    }
  }, 30_000);
  clock.unref();
  return {
    close: async () => {
      clearInterval(clock);
      await worker.close();
      await queue.close();
    },
  };
}
