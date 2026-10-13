import { ImageResponse } from "next/og";

export const alt = "Era AI — Footage in. Motion out.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const bar = (w: number, y: number) => <div style={{ position: "absolute", left: 0, top: y, width: w, height: 30, background: "#f3f0e8", borderRadius: 6 }} />;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "radial-gradient(90% 80% at 85% 110%, #2563EB 0%, rgba(37,99,235,0) 55%), linear-gradient(160deg, #1a1530 0%, #0B1120 100%)",
          color: "#f3f0e8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ position: "relative", width: 120, height: 110, display: "flex" }}>
            {bar(110, 10)}
            {bar(70, 46)}
            {bar(110, 82)}
            <div style={{ position: "absolute", left: 88, top: 0, width: 8, height: 120, background: "#2563EB", borderRadius: 4 }} />
          </div>
          <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -3 }}>era</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -5, lineHeight: 0.95 }}>Footage in.</div>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -5, lineHeight: 0.95, color: "#2563EB" }}>Motion out.</div>
          <div style={{ marginTop: 28, fontSize: 30, opacity: 0.75 }}>Captions, motion graphics and editing — built from your style brief.</div>
        </div>
      </div>
    ),
    size,
  );
}
