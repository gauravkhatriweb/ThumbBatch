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
          backgroundColor: "#001B29",
          backgroundImage:
            "radial-gradient(ellipse 70% 55% at 50% -10%, rgba(193, 18, 31, 0.34), rgba(120, 0, 0, 0.14) 45%, transparent 72%), radial-gradient(ellipse 80% 60% at 50% 110%, rgba(0, 48, 73, 0.9), transparent 70%)",
          color: "#FDF0D5",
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
                backgroundColor: "#003049",
                border: "1.5px solid rgba(102, 155, 188, 0.45)",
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
              <div style={{ width: "24px", height: "3px", borderRadius: "2px", backgroundColor: "#C1121F" }} />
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
              color: "#669BBC",
            }}
          >
            FREE · OPEN SOURCE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "880px" }}>
          <div style={{ fontSize: "72px", fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.03 }}>
            Your thumbnails. All in one place.
          </div>
          <div style={{ fontSize: "28px", color: "#9EC0D4", lineHeight: 1.4 }}>
            Collect and download YouTube thumbnails effortlessly. Free, simple, and open source.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid rgba(102, 155, 188, 0.28)",
            fontSize: "18px",
            color: "#FDF0D5",
          }}
        >
          <span>Collect in bulk · Choose image quality · Download together</span>
          <span style={{ color: "#669BBC" }}>thumb-batch.vercel.app</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
