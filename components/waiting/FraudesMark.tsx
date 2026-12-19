import Image from "next/image";
import type { CSSProperties } from "react";

type FraudesMarkProps = {
  src: string;
  variant: "army" | "rocket";
  className: string;
  alt?: string;
};

export default function FraudesMark({ src, variant, className, alt = "Fraudes" }: FraudesMarkProps) {
  return (
    <span
      className={`fraudes-mark fraudes-mark--${variant} ${className}`}
      style={{ "--fraudes-mark-image": `url("${src}")` } as CSSProperties}
    >
      <Image src={src} alt={alt} width={440} height={440} className="fraudes-mark__source" />
    </span>
  );
}
