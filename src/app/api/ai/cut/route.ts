import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle, readJson } from "@/lib/http";
import { smartCut, smartCutSchema } from "@/server/services/smart-cut";

// Mỗi user tối đa 1 lượt AI cắt đang chạy.
const globalForCut = globalThis as unknown as { smartCutBusy?: Set<string> };
const busy = (globalForCut.smartCutBusy ??= new Set<string>());

export function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const user = await requireUser();
    const input = smartCutSchema.parse(await readJson(req));
    if (busy.has(user.id)) throw new AppError("CONCURRENCY_LIMIT", "AI đang cắt video cho bạn, vui lòng chờ xong");
    busy.add(user.id);
    try {
      return await smartCut(user.id, input);
    } finally {
      busy.delete(user.id);
    }
  });
}
