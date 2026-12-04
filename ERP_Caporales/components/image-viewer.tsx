"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ImageViewerItem = {
  src: string;
  alt?: string;
  title?: string;
  kind?: "image" | "pdf";
};

type ImageViewerContextValue = {
  openImage: (item: ImageViewerItem) => void;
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
  const [item, setItem] = useState<ImageViewerItem | null>(null);

  const openImage = useCallback((nextItem: ImageViewerItem) => {
    setItem(nextItem);
  }, []);

  const closeImage = useCallback(() => {
    setItem(null);
  }, []);

  useEffect(() => {
    if (!item) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeImage();
    }

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [item, closeImage]);

  return (
    <ImageViewerContext.Provider value={{ openImage, closeImage }}>
      {children}

      {item && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={item.title ?? "Vista previa"}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/80 p-4"
          onClick={closeImage}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl2 bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-stone-200 px-4 py-3">
              <p className="truncate text-sm font-semibold text-stone-900">
                {item.title ?? "Vista previa"}
              </p>
              <button
                type="button"
                onClick={closeImage}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-lg text-stone-700 hover:bg-stone-200"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center bg-stone-950 p-2 sm:p-4">
              {item.kind === "pdf" ? (
                <iframe
                  src={item.src}
                  title={item.title ?? "Documento"}
                  className="h-[78vh] w-full rounded-lg bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.src}
                  alt={item.alt ?? item.title ?? "Imagen"}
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
