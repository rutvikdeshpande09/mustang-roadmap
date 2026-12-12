"use client";
import { useEffect, useState } from "react";

/** Shows a royal-blue monogram; swaps to /mhhs-logo.png if that file exists in /public. */
export default function Logo({ size = 36 }: { size?: number }) {
  const [hasFile, setHasFile] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setHasFile(true);
    img.src = "/mhhs-logo.png";
  }, []);
  if (hasFile)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/mhhs-logo.png" alt="Mountain House High School" style={{ height: size, width: "auto" }} className="shrink-0" />
    );
  return (
    <span aria-label="Mountain House High School" role="img" style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-[8px] bg-royal font-display leading-none text-white">
      <span style={{ fontSize: size * 0.62 }} className="italic">M</span>
    </span>
  );
}
