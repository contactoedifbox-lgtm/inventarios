"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useImageViewer } from "@/components/image-viewer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { compressImage } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import { publicImageUrl } from "@/lib/storage";

export type CostumeEventOption = {
  id: string;
  name: string;
  place: string;
  start_date: string;
  end_date: string;
};

export type CostumeInitial = {
  id: string;
  category: "macho" | "machona" | "warmi";
  suit_size: "S" | "S-M" | "M" | "M-L" | "L" | "L-XL" | "XL";
  shoe_size: number;
  grouping: string;
  year: number;
  includes_bells: boolean;
  accessories: { joyas?: boolean; calzon?: boolean; tulmas?: boolean };
  description: string | null;
  condition: string | null;
  rental_price: number;
  sale_price: number | null;
  is_for_rent: boolean;
  is_for_sale: boolean;
  sale_delivery_date: string | null;
  image_paths: string[];
  event_ids: string[];
};

const categories = [
  ["macho", "Macho"],
  ["machona", "Machona"],
  ["warmi", "Warmi"],
];

const suitSizes = ["S", "S-M", "M", "M-L", "L", "L-XL", "XL"];
const shoeSizes = Array.from({ length: 12 }, (_, index) => 35 + index);

export function CostumeForm({
  mode,
  userId,
  events,
  initial,
}: {
  mode: "create" | "edit";
  userId: string;
  events: CostumeEventOption[];
  initial?: CostumeInitial | null;
}) {
  const router = useRouter();
  const { openImages } = useImageViewer();
  const [supabase] = useState(() => createClient());
  const [costumeId] = useState(() => initial?.id ?? crypto.randomUUID());

  const [category, setCategory] = useState(initial?.category ?? "macho");
  const [suitSize, setSuitSize] = useState(initial?.suit_size ?? "M");
  const [shoeSize, setShoeSize] = useState(initial?.shoe_size ?? 40);
  const [grouping, setGrouping] = useState(initial?.grouping ?? "");
  const [year, setYear] = useState(initial?.year ?? new Date().getFullYear());
  const [includesBells, setIncludesBells] = useState(
    initial?.includes_bells ?? true,
  );
  const [joyas, setJoyas] = useState(initial?.accessories?.joyas ?? false);
  const [calzon, setCalzon] = useState(initial?.accessories?.calzon ?? false);
  const [tulmas, setTulmas] = useState(initial?.accessories?.tulmas ?? false);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [condition, setCondition] = useState(initial?.condition ?? "Bueno");
  const [rentalPrice, setRentalPrice] = useState(
    initial?.rental_price ? String(initial.rental_price) : "30000",
  );
  const [salePrice, setSalePrice] = useState(
    initial?.sale_price ? String(initial.sale_price) : "",
  );
  const [isForRent, setIsForRent] = useState(initial?.is_for_rent ?? true);
  const [isForSale, setIsForSale] = useState(initial?.is_for_sale ?? false);
  const [saleDate, setSaleDate] = useState(initial?.sale_delivery_date ?? "");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(
    initial?.event_ids ?? [],
  );
  const [existingImages, setExistingImages] = useState(
    initial?.image_paths ?? [],
  );
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const warmi = category === "warmi";
  const totalImageCount = existingImages.length + newFiles.length;
  const existingGallery = existingImages
    .map((path) => publicImageUrl(path))
    .filter((url): url is string => Boolean(url))
    .map((src, index) => ({
      src,
      alt: `Imagen del traje ${index + 1}`,
      title: `Imagen del traje ${index + 1}`,
    }));

  function addFiles(fileList: FileList | null) {
    const incoming = Array.from(fileList ?? []);
    if (incoming.length === 0) return;

    const available = 6 - totalImageCount;
    if (available <= 0) {
      setError("Ya tienes el máximo de 6 imágenes.");
      return;
    }

    setNewFiles((current) => [...current, ...incoming].slice(0, 6 - existingImages.length));
    if (incoming.length > available) {
      setError("Solo puedes tener hasta 6 imágenes en total.");
    }
  }

  function removeNewFile(index: number) {
    setNewFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function removeExistingImage(index: number) {
    setExistingImages((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function changeCategory(next: "macho" | "machona" | "warmi") {
    setCategory(next);
    if (next === "warmi") {
      setIncludesBells(false);
    } else {
      setJoyas(false);
      setCalzon(false);
      setTulmas(false);
    }
  }

  function toggleEvent(eventId: string) {
    setSelectedEvents((current) =>
      current.includes(eventId)
        ? current.filter((id) => id !== eventId)
        : [...current, eventId],
    );
  }

  async function uploadImages() {
    const paths: string[] = [];

    for (let index = 0; index < newFiles.length; index += 1) {
      const file = await compressImage(newFiles[index], {
        maxDimension: 1600,
        quality: 0.82,
        maxBytes: 900_000,
      });
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "webp";
      const path = `${userId}/${costumeId}/${Date.now()}-${index}.${extension}`;

      const { data, error: uploadError } = await supabase.storage
        .from("costume-images")
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
          cacheControl: "31536000",
        });

      if (uploadError) {
        throw new Error(`No se pudo subir la imagen: ${uploadError.message}`);
      }

      paths.push(data.path);
    }

    return paths;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!grouping.trim()) {
      setError("La agrupación es obligatoria.");
      return;
    }
    if (year < 1900 || year > 2100) {
      setError("El año del traje no es válido.");
      return;
    }
    if (isForRent && Number(rentalPrice) <= 0) {
      setError("El precio de arriendo debe ser mayor que cero.");
      return;
    }
    if (isForRent && selectedEvents.length === 0) {
      setError("Selecciona al menos un evento para el arriendo.");
      return;
    }
    if (isForSale) {
      if (!salePrice || Number(salePrice) < 10000) {
        setError("El precio de venta debe ser al menos 10.000 CLP.");
        return;
      }
      if (!saleDate) {
        setError("Indica la fecha desde la que el traje está disponible para venta.");
        return;
      }
    }

    if (totalImageCount < 3 || totalImageCount > 6) {
      setError("Debes tener entre 3 y 6 imágenes del traje.");
      return;
    }

    setLoading(true);

    try {
      const uploadedPaths = newFiles.length > 0 ? await uploadImages() : null;

      const accessories = warmi ? { joyas, calzon, tulmas } : {};

      if (mode === "create") {
        const imagePaths = uploadedPaths ?? [];
        const { error: rpcError } = await supabase.rpc("create_costume", {
          p_id: costumeId,
          p_category: category,
          p_suit_size: suitSize,
          p_shoe_size: shoeSize,
          p_grouping: grouping.trim(),
          p_year: year,
          p_includes_bells: warmi ? false : includesBells,
          p_accessories: accessories,
          p_description: description.trim() || null,
          p_condition: condition,
          p_rental_price: isForRent ? Number(rentalPrice) : 0,
          p_sale_price: isForSale ? Number(salePrice) : null,
          p_is_for_rent: isForRent,
          p_is_for_sale: isForSale,
          p_sale_delivery_date: isForSale ? saleDate : null,
          p_event_ids: selectedEvents,
          p_image_paths: imagePaths,
        });
        if (rpcError) throw new Error(rpcError.message);
      } else {
        const { error: rpcError } = await supabase.rpc("update_costume", {
          p_id: costumeId,
          p_category: category,
          p_suit_size: suitSize,
          p_shoe_size: shoeSize,
          p_grouping: grouping.trim(),
          p_year: year,
          p_includes_bells: warmi ? false : includesBells,
          p_accessories: accessories,
          p_description: description.trim() || null,
          p_condition: condition,
          p_rental_price: isForRent ? Number(rentalPrice) : 0,
          p_sale_price: isForSale ? Number(salePrice) : null,
          p_is_for_rent: isForRent,
          p_is_for_sale: isForSale,
          p_sale_delivery_date: isForSale ? saleDate : null,
          p_event_ids: selectedEvents,
          p_image_paths: [...existingImages, ...(uploadedPaths ?? [])],
        });
        if (rpcError) throw new Error(rpcError.message);
      }

      router.push("/panel/trajes");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo guardar el traje.",
      );
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Mis trajes
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {mode === "create" ? "Publicar un traje." : "Editar traje."}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Cada traje es una publicación independiente con sus propias fotos,
            tallas, accesorios, eventos y precios.
          </p>
        </div>
        <Link
          href="/panel/trajes"
          className="text-sm font-semibold text-primary hover:text-primary-dark"
        >
          ← Volver a mis trajes
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos del traje</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="category">Categoría</Label>
            <Select
              id="category"
              value={category}
              onChange={(event) =>
                changeCategory(event.target.value as "macho" | "machona" | "warmi")
              }
            >
              {categories.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="suitSize">Talla del traje</Label>
            <Select
              id="suitSize"
              value={suitSize}
              onChange={(event) =>
                setSuitSize(
                  event.target.value as
                    | "S"
                    | "S-M"
                    | "M"
                    | "M-L"
                    | "L"
                    | "L-XL"
                    | "XL",
                )
              }
            >
              {suitSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="shoeSize">Talla de botas o tacos</Label>
            <Select
              id="shoeSize"
              value={shoeSize}
              onChange={(event) => setShoeSize(Number(event.target.value))}
            >
              {shoeSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="grouping">Agrupación</Label>
            <Input
              id="grouping"
              value={grouping}
              onChange={(event) => setGrouping(event.target.value)}
              placeholder="Comparsa, fraternidad o agrupación"
              required
            />
          </div>
          <div>
            <Label htmlFor="year">Año del traje</Label>
            <Input
              id="year"
              type="number"
              min={1900}
              max={2100}
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
              required
            />
          </div>
          <div>
            <Label htmlFor="condition">Estado de conservación</Label>
            <Select
              id="condition"
              value={condition}
              onChange={(event) => setCondition(event.target.value)}
            >
              {["Nuevo", "Excelente", "Bueno", "Regular"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Detalles del traje, materiales, historia o recomendaciones."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Accesorios incluidos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {warmi ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Joyas", joyas, setJoyas],
                ["Calzón", calzon, setCalzon],
                ["Tulmas", tulmas, setTulmas],
              ].map(([label, checked, setter]) => (
                <label
                  key={label as string}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-4 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked as boolean}
                    onChange={(event) =>
                      (setter as (value: boolean) => void)(event.target.checked)
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span className="font-medium">{label as string}</span>
                </label>
              ))}
            </div>
          ) : (
            <label className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-4 text-sm">
              <input
                type="checkbox"
                checked={includesBells}
                onChange={(event) => setIncludesBells(event.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              <span className="font-medium">Incluye cascabeles</span>
            </label>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Precios y modalidad</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-4 text-sm">
              <input
                type="checkbox"
                checked={isForRent}
                onChange={(event) => setIsForRent(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
              />
              <span>
                <span className="font-semibold">Disponible para arriendo</span>
                <span className="mt-1 block text-muted">
                  El cliente paga un abono de 10.000 CLP o el total.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-4 text-sm">
              <input
                type="checkbox"
                checked={isForSale}
                onChange={(event) => setIsForSale(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
              />
              <span>
                <span className="font-semibold">Disponible para venta</span>
                <span className="mt-1 block text-muted">
                  Se retiran del arriendo al fijar la fecha de venta.
                </span>
              </span>
            </label>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {isForRent && (
              <div>
                <Label htmlFor="rentalPrice">Precio de arriendo (CLP)</Label>
                <Input
                  id="rentalPrice"
                  type="number"
                  min={1}
                  value={rentalPrice}
                  onChange={(event) => setRentalPrice(event.target.value)}
                />
              </div>
            )}
            {isForSale && (
              <>
                <div>
                  <Label htmlFor="salePrice">Precio de venta (CLP)</Label>
                  <Input
                    id="salePrice"
                    type="number"
                    min={10000}
                    value={salePrice}
                    onChange={(event) => setSalePrice(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="saleDate">Fecha de entrega de venta</Label>
                  <Input
                    id="saleDate"
                    type="date"
                    value={saleDate}
                    onChange={(event) => setSaleDate(event.target.value)}
                  />
                  <p className="mt-1.5 text-xs text-muted">
                    Desde esta fecha el traje deja de recibir nuevos arriendos.
                  </p>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Eventos habilitados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-6 text-muted">
            Elige los eventos aprobados para los que este traje está disponible.
          </p>
          {events.length === 0 ? (
            <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-primary">
              No hay eventos aprobados. Solicita o espera la aprobación de un
              evento antes de publicar para arriendo.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {events.map((event) => (
                <label
                  key={event.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(event.id)}
                    onChange={() => toggleEvent(event.id)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="font-medium">{event.name}</span>
                    <span className="block text-xs text-muted">{event.place}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Imágenes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-muted">
            Sube entre 3 y 6 fotos del traje. Las imágenes son públicas en el
            catálogo.
          </p>

          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">{totalImageCount} de 6 imágenes</p>
            <p
              className={
                totalImageCount >= 3
                  ? "text-xs font-medium text-success-foreground"
                  : "text-xs font-medium text-primary"
              }
            >
              {totalImageCount >= 3
                ? "Mínimo cumplido"
                : `Faltan ${3 - totalImageCount}`}
            </p>
          </div>

          {totalImageCount > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {existingImages.map((path, index) => {
                const url = publicImageUrl(path);
                return (
                  <div
                    key={`existing-${path}`}
                    className="relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-muted"
                  >
                    {url && (
                      <button
                        type="button"
                        onClick={() => openImages(existingGallery, index)}
                        className="h-full w-full"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Imagen del traje"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeExistingImage(index)}
                      className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary/70 text-sm text-white"
                      aria-label="Quitar imagen"
                    >
                      ×
                    </button>
                  </div>
                );
              })}

              {newFiles.map((file, index) => (
                <NewFilePreview
                  key={`new-${file.name}-${file.lastModified}-${index}`}
                  file={file}
                  onRemove={() => removeNewFile(index)}
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="newImages"
              className="inline-flex cursor-pointer items-center justify-center rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background"
            >
              Agregar imágenes
            </label>
            <input
              id="newImages"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
              className="hidden"
            />
            <p className="text-xs text-muted">
              Puedes agregarlas una por una. Máximo 6.
            </p>
          </div>
        </CardContent>
      </Card>

      {error && (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={loading}>
          {loading
            ? "Guardando…"
            : mode === "create"
              ? "Publicar traje"
              : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}

function NewFilePreview({
  file,
  onRemove,
}: {
  file: File;
  onRemove: () => void;
}) {
  const { openImage } = useImageViewer();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-muted">
      {url && (
        <button
          type="button"
          onClick={() =>
            openImage({ src: url, alt: file.name, title: file.name })
          }
          className="h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={file.name}
            className="h-full w-full object-cover"
          />
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary/70 text-sm text-white"
        aria-label="Quitar imagen"
      >
        ×
      </button>
    </div>
  );
}
