import { SettingsView } from "@/components/admin/biz/SettingsView";
import { db } from "@/lib/db";
import { getAdminSettings, listMusic } from "@/server/services/admin";
import { DEFAULT_IMAGE_ROUTING } from "@/server/services/job";
import { DEFAULT_STORY_SETTING } from "@/server/services/story";
import { adminPage } from "../guard";

export default async function AdminSettingsPage() {
  await adminPage();
  const [s, music, imageModels] = await Promise.all([
    getAdminSettings(),
    listMusic(),
    db.aiModel.findMany({ where: { kind: "IMAGE", enabled: true, provider: { notIn: ["MUSE", "LOCAL"] } }, orderBy: [{ sort: "asc" }, { id: "asc" }], select: { id: true, name: true } }),
  ]);
  const story = { ...DEFAULT_STORY_SETTING, ...(s.story ?? {}) };
  return (
    <SettingsView
      maintenance={Boolean(s.maintenance)}
      promptWriter={s.prompt_writer ?? { provider: "agy", model: "" }}
      story={{ ...story, assemble: { ...DEFAULT_STORY_SETTING.assemble, ...(story.assemble ?? {}) } }}
      packs={Array.isArray(s.credit_packs) ? s.credit_packs : []}
      museSlots={s.muse_slots ?? null}
      gateway={s.ai_gateway ? { order: s.ai_gateway.order, timeoutSec: s.ai_gateway.timeoutSec } : null}
      tracks={music.tracks.map((t) => ({ id: t.id, name: t.name }))}
      imageRouting={{ ...DEFAULT_IMAGE_ROUTING, ...(s.image_routing ?? {}) }}
      imageModels={imageModels}
    />
  );
}
