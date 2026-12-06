import { requireAdmin } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { updateMuseCookies } from "@/server/services/admin-ops";

// Body: { cookies } (JSON xuất từ trình duyệt, dict hoặc chuỗi Cookie): thay cookie của tài khoản rồi làm mới phiên.
export function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    await requireAdmin();
    return updateMuseCookies((await params).id, await readJson(req));
  });
}
