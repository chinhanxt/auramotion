import { SalesComposer } from "@/components/story/SalesComposer";

export const metadata = { title: "Video bán hàng · AuraMotion" };

export default function SalesPage() {
  return (
    <div className="px-3 pt-3 pb-16 sm:px-5 lg:px-6">
      <section className="relative mx-auto max-w-[1040px] pt-6 pb-10 sm:pt-12">
        <div className="pointer-events-none absolute inset-x-0 -top-10 h-72 opacity-60 blur-3xl" aria-hidden="true" style={{ background: "radial-gradient(40% 60% at 30% 40%, rgba(212,255,58,.22), transparent 70%), radial-gradient(35% 55% at 70% 50%, rgba(124,92,255,.3), transparent 70%)" }} />
        <h1 className="t-h1 relative mb-2 text-center">
          Ảnh sản phẩm. <span className="aura-text">Video bán hàng.</span>
        </h1>
        <p className="relative mb-6 text-center text-muted">Một lần bấm: cảnh quay, giọng đọc tiếng Việt, giá và lời kêu gọi mua — sẵn đăng TikTok/Reels.</p>
        <SalesComposer />
      </section>
    </div>
  );
}
