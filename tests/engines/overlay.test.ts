import { describe, expect, it } from "vitest";
import { salesOverlayHtml } from "@/server/engines/overlay";

describe("lớp chữ bán hàng (HyperFrames)", () => {
  it("đủ hợp đồng HyperFrames: thời lượng gốc, clip có mốc giờ, timeline đăng ký, GSAP chạy offline", () => {
    const html = salesOverlayHtml({ name: "Áo <thun>", price: "199k", points: ["Cotton 100%", "Form rộng"], cta: "Mua ngay" }, "9:16", 15);
    expect(html).toContain('data-composition-id="main" data-start="0" data-duration="15" data-width="1080" data-height="1920"');
    expect(html).toContain('<script src="assets/gsap.min.js"></script>');
    expect(html).toContain('window.__timelines["main"] = tl;');
    expect(html).toContain("Áo &lt;thun&gt;");
    expect(html).not.toContain("<thun>");
    expect(html.match(/class="clip point"/g)).toHaveLength(2);
    expect(html).toContain('id="end" class="clip" data-start="12.4"');
  });

  it("video ngắn thì bớt ý chính cho kịp đọc; 16:9 đổi khung", () => {
    const html = salesOverlayHtml({ name: "A", points: ["1", "2", "3", "4"] }, "16:9", 7);
    expect(salesOverlayHtml({ name: "A", points: ["1"] }, "16:9", 6)).not.toContain("class=\"clip point\"");
    expect(html.match(/class="clip point"/g)).toHaveLength(1);
    expect(html).toContain('data-width="1920" data-height="1080"');
    expect(html).toContain("Đặt mua ngay");
  });
});
