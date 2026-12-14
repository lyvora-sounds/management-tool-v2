import { ImageResponse } from "next/og";
import { KIKI_MARK_PATHS, KIKI_MARK_VIEWBOX } from "@/components/Shared/KikiLogo/KikiLogo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 180,
          height: 180,
                    background: "#09090b",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="84" height="100" viewBox={KIKI_MARK_VIEWBOX} fill="#fff" xmlns="http://www.w3.org/2000/svg">
          <circle {...KIKI_MARK_PATHS.headLeft} />
          <circle {...KIKI_MARK_PATHS.headRight} />
          <path d={KIKI_MARK_PATHS.bodyLeft} />
          <path d={KIKI_MARK_PATHS.bodyRight} />
        </svg>
      </div>
    ),
    { ...size }
  );
}
