import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { createKeyframes, keyframesSchema } from "@/server/services/job";

// Tạo 3 ảnh khởi đầu để người dùng chọn 1 ảnh làm khung đầu video.
export function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const user = await requireUser();
    return createKeyframes(user.id, keyframesSchema.parse(await readJson(req)));
  });
}
