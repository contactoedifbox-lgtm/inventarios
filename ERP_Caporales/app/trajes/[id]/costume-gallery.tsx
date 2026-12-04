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
  const { openImage } = useImageViewer();

  if (images.length === 0) {
    return (
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl2 border border-border bg-stone-100 text-5xl text-stone-400">
        ✦
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => openImage({ src: images[0], alt, title: alt })}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl2 border border-border bg-stone-100"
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
              onClick={() =>
                openImage({
                  src: url,
                  alt: `${alt} · imagen ${index + 2}`,
                  title: alt,
                })
              }
              className="relative aspect-square overflow-hidden rounded-xl border border-border bg-stone-100"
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
