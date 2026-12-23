import { ImageResponse } from "next/og";

export const alt = "ThumbBatch — Download YouTube thumbnails in bulk, privately.";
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
          padding: "64px 72px",
          backgroundColor: "#09090B",
          backgroundImage:
            "radial-gradient(circle at 85% 20%, rgba(220, 38, 38, 0.18), transparent 45%)",
          color: "#FAFAFA",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "12px",
              backgroundColor: "#111114",
              border: "2px solid rgba(255,255,255,0.16)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
            }}
          >
            <span style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
              TB
            </span>
            <div style={{ width: "30px", height: "4px", borderRadius: "2px", backgroundColor: "#DC2626" }} />
          </div>
          <span style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            ThumbBatch
          </span>
          <div
            style={{
              marginLeft: "auto",
              padding: "8px 16px",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.14)",
              backgroundColor: "#141418",
              color: "#A1A1AA",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            Manifest V3 · MIT Open Source
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div style={{ fontSize: "64px", fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.08 }}>
            Download YouTube thumbnails in bulk.
          </div>
          <div style={{ fontSize: "30px", color: "#A1A1AA", lineHeight: 1.35 }}>
            Scan entire channels with automatic scrolling, verify true pixel dimensions, and export clean ZIP archives locally in Chrome.
          </div>
        </div>

        {/* Bottom capability pills */}
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          {[
            "Full-Channel Side Panel",
            "JPG · PNG · WebP",
            "No 50-Video Cap",
            "Zero Backend & No Tracking",
          ].map((label) => (
            <div
              key={label}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                backgroundColor: "#141418",
                border: "1px solid rgba(255,255,255,0.12)",
                fontSize: "18px",
                color: "#E4E4E7",
                fontWeight: 600,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
