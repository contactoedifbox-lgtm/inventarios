"use client";

import Image from "next/image";
import { useImageViewer } from "@/components/image-viewer";
import { cn } from "@/lib/utils";

export function ClickableImage({
  src,
  alt,
  title,
  className,
  sizes,
}: {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  sizes?: string;
}) {
  const { openImage } = useImageViewer();

  return (
    <button
      type="button"
      onClick={() => openImage({ src, alt, title: title ?? alt })}
      className={cn("relative block overflow-hidden", className)}
      aria-label={`Abrir ${title ?? alt}`}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? "(max-width: 768px) 100vw, 33vw"}
        className="object-cover"
      />
    </button>
  );
}
