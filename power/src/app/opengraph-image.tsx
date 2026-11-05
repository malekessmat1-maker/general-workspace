import { ImageResponse } from "next/og";

export const alt = "POWER — Content that commands attention.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 56, height: 56, borderRadius: 17, background: "#0B0B0D", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 30, fontWeight: 800 }}>P</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1.5, color: "#0B0B0D" }}>POWER</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 600, letterSpacing: -4, lineHeight: 0.98, color: "#0B0B0D", maxWidth: 900 }}>Content that commands attention.</div>
          <div style={{ marginTop: 36, display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 120, height: 10, borderRadius: 10, background: "#E31737" }} />
            <div style={{ fontSize: 26, color: "#8b8a87" }}>Editing · Motion design · Strategy · Distribution</div>
          </div>
        </div>
        <div style={{ position: "absolute", right: -120, top: -120, width: 460, height: 460, borderRadius: 230, background: "radial-gradient(circle, rgba(227,23,55,0.55), rgba(227,23,55,0) 70%)" }} />
      </div>
    ),
    size,
  );
}
