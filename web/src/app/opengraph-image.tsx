import { ImageResponse } from "next/og";

export const alt = "ThumbBatch — Your thumbnails. All in one place.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          backgroundColor: "#060608",
          backgroundImage:
            "radial-gradient(ellipse 65% 50% at 50% 0%, rgba(229, 72, 77, 0.16), transparent 72%)",
          color: "#F4F1EC",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                backgroundColor: "#0D0E12",
                border: "1.5px solid rgba(244, 241, 236, 0.16)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
              }}
            >
              <span style={{ fontSize: "20px", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
                TB
              </span>
              <div style={{ width: "24px", height: "3px", borderRadius: "2px", backgroundColor: "#E5484D" }} />
            </div>
            <span style={{ fontSize: "24px", fontWeight: 600, letterSpacing: "-0.02em" }}>
              ThumbBatch
            </span>
          </div>

          <span
            style={{
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.18em",
              color: "#9E9B94",
            }}
          >
            FREE · OPEN SOURCE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "880px" }}>
          <div style={{ fontSize: "72px", fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.03 }}>
            Your thumbnails. All in one place.
          </div>
          <div style={{ fontSize: "28px", color: "#9E9B94", lineHeight: 1.4 }}>
            Collect and download YouTube thumbnails effortlessly. Free, simple, and open source.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid rgba(244, 241, 236, 0.1)",
            fontSize: "18px",
            color: "#D6D3CC",
          }}
        >
          <span>Collect in bulk · Choose image quality · Download together</span>
          <span style={{ color: "#9E9B94" }}>thumb-batch.vercel.app</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
