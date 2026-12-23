"use client";

import { useRef, useState } from "react";
import { useActivePolling, applyEvent } from "@/components/library/useJobFeed";
import { useJobEvents } from "@/components/realtime/Events";
import { AuraBar } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { FadeImage } from "@/components/ui/Media";
import { ACTIVE_STATUSES, jobErrorText, ratioCss, type JobItem } from "@/lib/api-client";
import { AutoTextarea } from "./Composer";

export type KeyframeSet = { group: string; prompt: string; aspectRatio: string; jobs: JobItem[] };

// Bước chọn khung đầu: 3 ảnh AI tạo từ cùng mô tả; chọn 1 ảnh → tạo video từ ảnh đó, hoặc mô tả lại để tạo 3 ảnh mới.
export function KeyframePicker({
  pick,
  onChange,
  onChoose,
  onRetry,
  onClose,
  choosing,
  retrying,
}: {
  pick: KeyframeSet;
  onChange: (pick: KeyframeSet) => void;
  onChoose: (url: string) => void;
  onRetry: (prompt: string) => void;
  onClose: () => void;
  choosing: boolean;
  retrying: boolean;
}) {
  const [again, setAgain] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);

  // Hai ảnh xong gần như cùng lúc: sự kiện sau tới trước khi render lại, phải cộng dồn trên bản mới nhất.
  const latest = useRef(pick);
  latest.current = pick;
  useJobEvents((e) => {
    const cur = latest.current;
    const i = cur.jobs.findIndex((j) => j.id === e.id);
    if (i < 0) return;
    const next = applyEvent(cur.jobs[i], e);
    if (next === cur.jobs[i]) return;
    const jobs = cur.jobs.slice();
    jobs[i] = next;
    latest.current = { ...cur, jobs };
    onChange(latest.current);
  });
  useActivePolling(pick.jobs);

  const ratio = ratioCss(pick.aspectRatio);
  const doneCount = pick.jobs.filter((j) => j.status === "SUCCEEDED" && j.resultUrls[0]).length;
  const allSettled = pick.jobs.every((j) => !ACTIVE_STATUSES.includes(j.status));

  return (
    <section className="mb-5 rounded-m3 bg-s1 p-3 hairline sm:p-4" aria-label="Chọn khung đầu cho video">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Chọn 1 ảnh làm khung đầu</p>
          <p className="line-clamp-1 text-[13px] text-muted">{pick.prompt}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="press rounded-full p-1.5 text-muted hover:bg-white/[.08] hover:text-fg">
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {pick.jobs.map((job, i) => {
          const url = job.resultUrls[0];
          const done = job.status === "SUCCEEDED" && Boolean(url);
          const active = ACTIVE_STATUSES.includes(job.status);
          const selected = chosen === url && done;
          return (
            <button
              key={job.id}
              type="button"
              disabled={!done || choosing}
              onClick={() => {
                setChosen(url);
                onChoose(url);
              }}
              aria-label={done ? `Tạo video từ ảnh ${i + 1}` : `Ảnh ${i + 1}`}
              className={cx(
                "group/pick relative overflow-hidden rounded-m2 bg-s2 hairline",
                done && "press cursor-pointer",
                selected && "ring-2 ring-accent",
              )}
              style={{ aspectRatio: ratio }}
            >
              {done ? (
                <>
                  <FadeImage src={url} alt={`Ảnh ${i + 1}`} className="absolute inset-0" />
                  <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-full bg-black/60 px-2 py-1.5 text-[12px] font-medium opacity-100 backdrop-blur sm:opacity-0 sm:group-hover/pick:opacity-100">
                    <Icon name={selected && choosing ? "clock" : "video"} size={13} />
                    {selected && choosing ? "Đang tạo video…" : "Tạo video từ ảnh này"}
                  </span>
                </>
              ) : active ? (
                <div className="skel skel-aura absolute inset-0 flex flex-col justify-end p-2.5">
                  <AuraBar value={typeof job.progress === "number" ? job.progress : null} />
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                  <Icon name="alert" size={18} className="text-danger" />
                  <p className="line-clamp-2 text-[11px] text-muted">{job.error ? jobErrorText(job.error) : "Không tạo được"}</p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <form
        className="mt-3 flex items-end gap-2 rounded-m2 bg-white/[.04] p-2 hairline"
        onSubmit={(e) => {
          e.preventDefault();
          if (again.trim()) onRetry(again.trim());
        }}
      >
        <AutoTextarea
          value={again}
          onChange={setAgain}
          placeholder={allSettled && doneCount === 0 ? "Không tạo được ảnh — mô tả lại để thử tiếp…" : "Chưa ưng cả 3? Mô tả lại để tạo 3 ảnh mới…"}
          onSubmit={() => again.trim() && onRetry(again.trim())}
          className="min-h-9 px-1.5 py-1 text-[14px]"
          ariaLabel="Mô tả lại"
        />
        <Button type="submit" size="sm" variant="primary" disabled={!again.trim() || retrying} className="shrink-0">
          <Icon name="refresh" size={14} />
          3 ảnh mới
        </Button>
      </form>
    </section>
  );
}
