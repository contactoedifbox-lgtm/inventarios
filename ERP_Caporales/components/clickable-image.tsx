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
  gallery,
}: {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  sizes?: string;
  gallery?: { src: string; alt: string; title?: string }[];
}) {
  const { openImage, openImages } = useImageViewer();

  function handleClick() {
    if (gallery && gallery.length > 1) {
      const index = gallery.findIndex((item) => item.src === src);
      openImages(gallery, index >= 0 ? index : 0);
      return;
    }

    openImage({ src, alt, title: title ?? alt });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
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
