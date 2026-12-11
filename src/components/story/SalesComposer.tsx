"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RatioShape } from "@/components/studio/Composer";
import { useErrorToast } from "@/components/studio/errors";
import { MusicPicker } from "@/components/studio/MusicPicker";
import { RefSlot } from "@/components/studio/RefSlot";
import { VoicePicker, type VoiceValue } from "@/components/studio/VoicePicker";
import { Notice } from "@/components/ui/Bits";
import { Spinner } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Controls";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Segmented";
import { apiCached, formatCredit, postJson, type Catalog, type StoryItem } from "@/lib/api-client";
import { useShotQuote, useStoryCatalog } from "./useStoryCatalog";

const field =
  "w-full rounded-m1 bg-white/[.04] px-3 py-2.5 text-[15px] shadow-[inset_0_0_0_1px_var(--color-line2)] outline-none placeholder:text-dim focus:shadow-[inset_0_0_0_1px_var(--color-accent)]";

// Ý tưởng gửi cho AI lập kịch bản: cảnh quay sản phẩm, KHÔNG chữ trên hình (chữ phủ sau bằng HyperFrames).
export function salesIdea(name: string, points: string[], hasPhoto: boolean): string {
  return [
    `Video quảng cáo bán hàng ngắn cho sản phẩm: ${name}.`,
    points.length ? `Điểm nổi bật: ${points.join("; ")}.` : "",
    hasPhoto ? "Mỗi cảnh bắt đầu từ ảnh sản phẩm thật, giữ nguyên hình dáng, màu và nhãn sản phẩm." : "",
    "Cảnh quay sản phẩm đẹp, ánh sáng studio, chuyển động camera mượt, không chữ, không logo lạ trên hình.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function SalesComposer() {
  const router = useRouter();
  const showError = useErrorToast();
  const cat = useStoryCatalog();
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [cta, setCta] = useState("Đặt mua ngay");
  const [aspect, setAspect] = useState("9:16");
  const [shotCount, setShotCount] = useState(3);
  const [voice, setVoice] = useState<VoiceValue>({});
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [musicId, setMusicId] = useState("");
  const [assembleCat, setAssembleCat] = useState<Catalog | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiCached<Catalog>("/api/catalog?kind=assemble").then(setAssembleCat, () => setAssembleCat(null));
  }, []);

  const points = pointsText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const total = useShotQuote(cat?.videoModel ?? null, aspect, 5, shotCount);
  const blocked = cat?.videoUnavailable === true;
  const ratios = (cat?.ratios ?? ["9:16", "16:9", "1:1"]).filter((r) => ["9:16", "16:9", "1:1"].includes(r));
  const canSubmit = name.trim() !== "" && !busy && !uploading && !voiceBusy && !blocked;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const { story } = await postJson<{ story: StoryItem }>("/api/stories", {
        idea: salesIdea(name.trim(), points, Boolean(photo)),
        title: name.trim().slice(0, 120),
        aspect,
        shotCount,
        shotDurationSec: 5,
        mode: "PARALLEL",
        autoRun: true,
        autoAssemble: true,
        assemble: { ...(musicId ? { musicId } : {}), ...(voice.preset ? { voice: { preset: voice.preset } } : {}) },
        product: {
          name: name.trim(),
          points,
          ...(price.trim() ? { price: price.trim() } : {}),
          ...(cta.trim() ? { cta: cta.trim() } : {}),
          ...(photo ? { imageUrl: photo } : {}),
        },
      });
      router.push(`/studio/story/${story.id}`);
    } catch (e) {
      showError(e);
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="mx-auto w-full max-w-[1040px] space-y-5 rounded-m4 bg-s1 p-4 shadow-[0_0_0_1px_var(--color-line2),0_30px_80px_-30px_rgba(124,92,255,.35)] sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="shrink-0">
          <p className="t-label mb-2">Ảnh sản phẩm</p>
          <RefSlot value={photo} onChange={setPhoto} onBusyChange={setUploading} label="Ảnh sản phẩm" />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <label className="block space-y-1.5">
            <span className="t-label">Tên sản phẩm *</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nước hoa Hổ Phách 50ml" className={field} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="t-label">Giá</span>
              <input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={40} placeholder="299.000đ" className={field} />
            </label>
            <label className="block space-y-1.5">
              <span className="t-label">Lời kêu gọi</span>
              <input value={cta} onChange={(e) => setCta(e.target.value)} maxLength={40} placeholder="Đặt mua ngay" className={field} />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="t-label">Ý chính (mỗi dòng 1 ý, tối đa 4)</span>
            <textarea
              value={pointsText}
              onChange={(e) => setPointsText(e.target.value)}
              rows={4}
              placeholder={"Lưu hương 12 giờ\nChai thủy tinh cao cấp\nFreeship toàn quốc"}
              className={`${field} resize-none`}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line pt-4">
        <Segmented
          size="sm"
          ariaLabel="Tỷ lệ khung"
          options={ratios.map((r) => ({ value: r, label: <><RatioShape ratio={r} size={12} />{r}</> }))}
          value={aspect}
          onChange={setAspect}
        />
        <div className="flex items-center gap-3">
          <span className="text-sm whitespace-nowrap text-fg/80">Số cảnh (5s)</span>
          <Stepper value={shotCount} onChange={setShotCount} min={2} max={4} ariaLabel="Số cảnh" />
        </div>
      </div>

      {assembleCat && (
        <div className="grid gap-5 border-t border-line pt-4 lg:grid-cols-2">
          <div>
            <p className="t-label mb-2">Giọng đọc</p>
            <VoicePicker value={voice} onChange={(v) => setVoice({ preset: v.preset })} planRank={0} onBusyChange={setVoiceBusy} />
          </div>
          <div>
            <p className="t-label mb-2">Nhạc nền</p>
            <MusicPicker tracks={assembleCat.music ?? []} value={musicId} onChange={setMusicId} />
          </div>
        </div>
      )}

      {blocked && <Notice tone="warn">Video Muse tạm không khả dụng.</Notice>}

      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
        <p className="text-sm text-muted">
          AI lập kịch bản → quay {shotCount} cảnh từ ảnh sản phẩm → lồng giọng đọc tên, giá, ý chính → phủ chữ và thẻ “{cta.trim() || "Đặt mua ngay"}”.
          {total !== null && <span className="text-fg/80"> Quay cảnh ≈ {formatCredit(total)} Credit.</span>}
        </p>
        <button
          type="submit"
          disabled={!canSubmit}
          className="press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-m2 bg-accent px-6 text-[15px] font-bold text-accent-ink shadow-[0_10px_30px_-10px_rgba(212,255,58,.6)] hover:bg-[#e0ff6b] disabled:bg-white/[.08] disabled:text-muted disabled:shadow-none sm:ml-auto"
        >
          {busy ? <Spinner /> : <Icon name="sparkle" size={18} />}
          Tạo video bán hàng
        </button>
      </div>
    </form>
  );
}
