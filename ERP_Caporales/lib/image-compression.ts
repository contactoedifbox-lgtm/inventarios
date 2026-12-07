export type ImageCompressionOptions = {
  maxDimension?: number;
  quality?: number;
  maxBytes?: number;
};

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

function extensionForType(type: string): string {
  switch (type) {
    case "image/webp":
      return "webp";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/avif":
      return "avif";
    default:
      return "jpg";
  }
}

async function loadImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback a HTMLImageElement para navegadores sin soporte completo.
    }
  }

  const url = URL.createObjectURL(file);
  const image = new Image();

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("No se pudo leer la imagen"));
    image.src = url;
  });

  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    cleanup: () => URL.revokeObjectURL(url),
  };
}

/**
 * Comprime una imagen en el navegador antes de subirla.
 * Objetivo: 1600 px en el lado mayor, WebP ~0.82 y máximo ~900 KB.
 * Las imágenes muy pequeñas o los PDFs se devuelven sin cambios.
 */
export async function compressImage(
  file: File,
  options: ImageCompressionOptions = {},
): Promise<File> {
  const {
    maxDimension = 1600,
    quality = 0.82,
    maxBytes = 900_000,
  } = options;

  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    return file;
  }

  try {
    const { source, width, height, cleanup } = await loadImage(file);
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      cleanup();
      return file;
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, targetWidth, targetHeight);
    cleanup();

    let outputType = "image/webp";
    let currentQuality = quality;
    let blob = await canvasToBlob(canvas, outputType, currentQuality);

    if (!blob) {
      outputType = "image/jpeg";
      currentQuality = Math.max(0.85, quality);
      blob = await canvasToBlob(canvas, outputType, currentQuality);
    }

    if (!blob) {
      return file;
    }

    while (blob.size > maxBytes && currentQuality > 0.55) {
      currentQuality = Math.max(0.55, currentQuality - 0.08);
      const next = await canvasToBlob(canvas, outputType, currentQuality);
      if (!next) break;
      blob = next;
      if (currentQuality === 0.55) break;
    }

    if (blob.size >= file.size) {
      return file;
    }

    // Algunos navegadores no codifican WebP y devuelven PNG aunque se solicite
    // WebP. Usamos el tipo real del blob para nombrar y declarar el archivo.
    const actualType = blob.type || outputType;
    const extension = extensionForType(actualType);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "imagen";

    return new File([blob], `${baseName}.${extension}`, {
      type: actualType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
