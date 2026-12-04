"use client";

import Image from "next/image";
import { useImageViewer } from "@/components/image-viewer";

export function CostumeGallery({
  images,
  alt,
}: {
  images: string[];
  alt: string;
}) {
  const { openImages } = useImageViewer();
  const gallery = images.map((src, index) => ({
    src,
    alt: `${alt} · imagen ${index + 1}`,
    title: `${alt} · imagen ${index + 1}`,
  }));

  if (images.length === 0) {
    return (
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl2 border border-border bg-surface-muted text-5xl text-muted">
        ✦
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => openImages(gallery, 0)}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl2 border border-border bg-surface-muted"
        aria-label={`Abrir imagen de ${alt}`}
      >
        <Image
          src={images[0]}
          alt={alt}
          fill
          sizes="(max-width: 1024px) 100vw, 55vw"
          className="object-cover"
          priority
        />
      </button>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {images.slice(1, 9).map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => openImages(gallery, index + 1)}
              className="relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-muted"
              aria-label={`Abrir imagen ${index + 2} de ${alt}`}
            >
              <Image
                src={url}
                alt={`${alt} · imagen ${index + 2}`}
                fill
                sizes="20vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
