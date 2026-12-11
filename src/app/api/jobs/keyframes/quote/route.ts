import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { quoteKeyframes } from "@/server/services/job";

const schema = z.object({ aspectRatio: z.string().min(1), imageModelId: z.string().min(1).optional() });

export function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const user = await requireUser();
    const r = await quoteKeyframes(user.id, schema.parse(await readJson(req)));
    return { cost: Number(r.cost), imageModelId: r.imageModelId };
  });
}
