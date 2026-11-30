import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

/**
 * The shared Open Graph card: cream background, huge Bebas title,
 * Cormorant italic subtitle, site URL at the bottom. Case-study pages
 * reuse it with their own title/subtitle.
 */
export async function renderOgImage({
  title = "Anas Elrahmani",
  subtitle = "CS Student & AI Researcher",
  eyebrow = "Portfolio",
}: { title?: string; subtitle?: string; eyebrow?: string } = {}) {
  const [bebas, cormorantItalic, dmSans] = await Promise.all([
    font("BebasNeue-Regular.woff"),
    font("CormorantGaramond-Italic.woff"),
    font("DMSans-Regular.woff"),
  ]);
  const long = title.length > 16;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F5F2EB",
          color: "#111111",
          padding: "64px 72px",
          backgroundImage:
            "linear-gradient(rgba(17,17,17,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,17,0.05) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ fontFamily: "DM Sans", fontSize: 20, letterSpacing: 6, textTransform: "uppercase", color: "#555555" }}>
            {eyebrow}
          </div>
          <div style={{ width: 80, height: 1, background: "rgba(17,17,17,0.3)" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontFamily: "Bebas Neue",
              fontSize: long ? 150 : 196,
              lineHeight: 0.9,
              letterSpacing: -1,
              textTransform: "uppercase",
            }}
          >
            {title}
          </div>
          <div style={{ fontFamily: "Cormorant Garamond", fontStyle: "italic", fontSize: 58, marginTop: 18, color: "#333333" }}>
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(17,17,17,0.15)",
            paddingTop: 22,
            fontFamily: "DM Sans",
            fontSize: 22,
            color: "#555555",
          }}
        >
          <span>anaselrahmani.dev</span>
          <span>Doha, Qatar</span>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Bebas Neue", data: bebas, weight: 400, style: "normal" },
        { name: "Cormorant Garamond", data: cormorantItalic, weight: 400, style: "italic" },
        { name: "DM Sans", data: dmSans, weight: 400, style: "normal" },
      ],
    }
  );
}
