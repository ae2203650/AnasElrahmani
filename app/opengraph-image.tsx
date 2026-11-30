import { OG_SIZE, renderOgImage } from "@/lib/og";

export const alt = "Anas Elrahmani, CS Student & AI Researcher";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage();
}
