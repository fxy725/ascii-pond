import { ImageResponse } from "next/og";
import { site } from "@/content/site";

export const alt = site.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: "#1a1917",
        color: "#fff7f0",
        padding: "72px 80px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", color: "#96918b", fontSize: 28 }}>
        {new URL(site.url).hostname}
      </div>
      <div style={{ display: "flex", marginTop: 52, fontSize: 132 }}>
        {site.name}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 18,
          color: "#b9b3ac",
          fontSize: 36,
        }}
      >
        {site.description}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: "auto" }}>
        {Array.from({ length: 39 }, (_, index) => (
          <div
            key={index}
            style={{
              width: 15,
              height: 15,
              borderRadius: "50%",
              background: index % 7 < 3 ? "#8e8b7c" : "#36342e",
            }}
          />
        ))}
      </div>
    </div>,
    size,
  );
}
