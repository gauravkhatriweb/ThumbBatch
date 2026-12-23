import { ImageResponse } from "next/og";

export const alt = "ThumbBatch — Every thumbnail. One simple workflow.";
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
          padding: "72px 80px",
          backgroundColor: "#08080A",
          color: "#F5F5F7",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "12px",
                backgroundColor: "#111114",
                border: "1.5px solid rgba(255,255,255,0.14)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
              }}
            >
              <span style={{ fontSize: "22px", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
                TB
              </span>
              <div style={{ width: "26px", height: "3.5px", borderRadius: "2px", backgroundColor: "#DC2626" }} />
            </div>
            <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              ThumbBatch
            </span>
          </div>

          <span
            style={{
              fontSize: "16px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#9A9AA6",
            }}
          >
            FREE · OPEN SOURCE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px", maxWidth: "900px" }}>
          <div style={{ fontSize: "68px", fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.04 }}>
            Every thumbnail. One simple workflow.
          </div>
          <div style={{ fontSize: "28px", color: "#9A9AA6", lineHeight: 1.4 }}>
            Collect, select, and download YouTube thumbnails in batches. Free, fast, and open source.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "28px", fontSize: "19px", color: "#D4D4D8" }}>
          <span>Collect in Bulk</span>
          <span style={{ color: "#52525B" }}>·</span>
          <span>Choose Your Quality</span>
          <span style={{ color: "#52525B" }}>·</span>
          <span>Download Together</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
