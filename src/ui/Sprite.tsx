import { useEffect, useState } from "react";
import { asset } from "../game/assets";

export function Sprite({
  frames,
  size,
  topple = false,
  alt = "",
}: {
  frames: string[];
  size: number;
  topple?: boolean;
  alt?: string;
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (frames.length < 2) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % frames.length), 180);
    return () => window.clearInterval(t);
  }, [frames]);
  const src = frames[i % Math.max(1, frames.length)];
  if (!src) return null;
  return (
    <img
      src={asset(src)}
      alt={alt}
      className={topple ? "sprite topple" : "sprite"}
      style={{ height: size }}
    />
  );
}
