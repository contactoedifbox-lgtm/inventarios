"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ImageViewerImage = {
  src: string;
  alt?: string;
  title?: string;
  kind?: "image" | "pdf";
};

export type ImageViewerItem = ImageViewerImage;

type ViewerState = {
  images: ImageViewerImage[];
  index: number;
};

type ImageViewerContextValue = {
  openImage: (item: ImageViewerImage) => void;
  openImages: (images: ImageViewerImage[], index?: number) => void;
  closeImage: () => void;
};

const ImageViewerContext = createContext<ImageViewerContextValue | null>(null);

export function useImageViewer() {
  const context = useContext(ImageViewerContext);

  if (!context) {
    throw new Error("useImageViewer debe usarse dentro de ImageViewerProvider");
  }

  return context;
}

export function ImageViewerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [viewer, setViewer] = useState<ViewerState | null>(null);

  const openImage = useCallback((item: ImageViewerImage) => {
    setViewer({ images: [item], index: 0 });
  }, []);

  const openImages = useCallback(
    (images: ImageViewerImage[], index = 0) => {
      if (images.length === 0) return;
      setViewer({
        images,
        index: Math.min(Math.max(index, 0), images.length - 1),
      });
    },
    [],
  );

  const closeImage = useCallback(() => {
    setViewer(null);
  }, []);

  const nextImage = useCallback(() => {
    setViewer((current) =>
      current
        ? {
            ...current,
            index: (current.index + 1) % current.images.length,
          }
        : current,
    );
  }, []);

  const previousImage = useCallback(() => {
    setViewer((current) =>
      current
        ? {
            ...current,
            index:
              (current.index - 1 + current.images.length) %
              current.images.length,
          }
        : current,
    );
  }, []);

  useEffect(() => {
    if (!viewer) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeImage();
      if (event.key === "ArrowRight") nextImage();
      if (event.key === "ArrowLeft") previousImage();
    }

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [viewer, closeImage, nextImage, previousImage]);

  const current = viewer ? viewer.images[viewer.index] : null;
  const hasMultiple = Boolean(viewer && viewer.images.length > 1);

  return (
    <ImageViewerContext.Provider value={{ openImage, openImages, closeImage }}>
      {children}

      {viewer && current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.title ?? "Vista previa"}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-primary/70 p-4 backdrop-blur-sm"
          onClick={closeImage}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl2 border border-white/70 bg-surface/95 shadow-glow backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {current.title ?? current.alt ?? "Vista previa"}
                </p>
                {hasMultiple && (
                  <p className="text-xs text-muted">
                    {viewer.index + 1} de {viewer.images.length}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeImage}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-lg text-foreground transition-colors hover:bg-border"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center bg-primary-active p-2 sm:p-4">
              {hasMultiple && (
                <>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      previousImage();
                    }}
                    className="absolute left-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-primary/75 text-white shadow-[0_12px_24px_-12px_rgba(14,29,56,0.9)] backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-primary-active sm:left-4"
                    aria-label="Imagen anterior"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-6 w-6"
                      aria-hidden="true"
                    >
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      nextImage();
                    }}
                    className="absolute right-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-primary/75 text-white shadow-[0_12px_24px_-12px_rgba(14,29,56,0.9)] backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-primary-active sm:right-4"
                    aria-label="Imagen siguiente"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-6 w-6"
                      aria-hidden="true"
                    >
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </button>
                </>
              )}

              {current.kind === "pdf" ? (
                <iframe
                  src={current.src}
                  title={current.title ?? "Documento"}
                  className="h-[78vh] w-full rounded-lg bg-surface"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={current.src}
                  alt={current.alt ?? current.title ?? "Imagen"}
                  className="max-h-[78vh] max-w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </ImageViewerContext.Provider>
  );
}
