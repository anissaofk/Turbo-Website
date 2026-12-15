"use client";

import { useRef, useState } from "react";
import { IconChevron, IconImage, IconTrash } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { processImage } from "@/lib/account/images";
import { MAX_PHOTOS, PHOTO_BUCKET, type ListingPhoto } from "@/lib/account/listings";
import { getSupabase } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { Notice } from "@/components/auth/AuthUi";

/**
 * Photos d'une annonce : import multiple (téléphone compris) par sélection ou
 * glisser-déposer, compression, réorganisation par glisser-déposer (ou
 * boutons ← →), photo principale, remplacement, suppression. La première
 * photo est la photo principale.
 */
export function PhotoManager({
  folder,
  listingId,
  photos,
  onChange,
}: {
  /** Dossier de rangement : l'utilisateur, ou l'entreprise pour l'inventaire. */
  folder: string;
  listingId: string;
  photos: ListingPhoto[];
  onChange: (next: ListingPhoto[]) => void;
}) {
  const { t } = useLanguage();
  const p = t.dash.editor.photos;
  const input = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<ListingPhoto | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  async function upload(files: File[]) {
    const supabase = getSupabase();
    if (!supabase) return;
    const room = MAX_PHOTOS - photos.length;
    const batch = files.slice(0, Math.max(0, room));
    const errs: string[] = [];
    if (files.length > room) errs.push(p.tooMany.replace("{max}", String(MAX_PHOTOS)));
    let current = [...photos];
    setProgress({ done: 0, total: batch.length });
    for (const [i, file] of batch.entries()) {
      const processed = await processImage(file, { maxSize: 1920 });
      if (typeof processed === "string") {
        errs.push(`${file.name} : ${p.errors[processed]}`);
      } else {
        const path = `${folder}/${listingId}/${crypto.randomUUID()}.jpg`;
        const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, processed.blob, { contentType: "image/jpeg" });
        if (up.error) {
          errs.push(`${file.name} : ${p.errors.upload}`);
        } else {
          const { data, error } = await supabase
            .from("listing_photos")
            .insert({ listing_id: listingId, path, position: current.length, width: processed.width, height: processed.height })
            .select("id, listing_id, path, position")
            .single();
          if (error || !data) {
            await supabase.storage.from(PHOTO_BUCKET).remove([path]);
            errs.push(`${file.name} : ${p.errors.upload}`);
          } else {
            current = [...current, { ...(data as ListingPhoto), url: URL.createObjectURL(processed.blob) }];
            onChange(current);
          }
        }
      }
      setProgress({ done: i + 1, total: batch.length });
    }
    setProgress(null);
    setErrors(errs);
  }

  /** Remplace l'image d'une photo en gardant sa place. */
  async function replace(photo: ListingPhoto, file: File) {
    const supabase = getSupabase();
    if (!supabase) return;
    setProgress({ done: 0, total: 1 });
    const processed = await processImage(file, { maxSize: 1920 });
    const errs: string[] = [];
    if (typeof processed === "string") {
      errs.push(`${file.name} : ${p.errors[processed]}`);
    } else {
      const path = `${folder}/${listingId}/${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, processed.blob, { contentType: "image/jpeg" });
      const row = up.error
        ? null
        : await supabase
            .from("listing_photos")
            .update({ path, width: processed.width, height: processed.height })
            .eq("id", photo.id)
            .select("id")
            .maybeSingle();
      if (!row || row.error || !row.data) {
        if (!up.error) await supabase.storage.from(PHOTO_BUCKET).remove([path]);
        errs.push(`${file.name} : ${p.errors.upload}`);
      } else {
        await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]);
        onChange(photos.map((x) => (x.id === photo.id ? { ...x, path, url: URL.createObjectURL(processed.blob) } : x)));
      }
    }
    setProgress(null);
    setErrors(errs);
  }

  async function persistOrder(next: ListingPhoto[]) {
    const ordered = next.map((photo, i) => ({ ...photo, position: i }));
    onChange(ordered);
    const supabase = getSupabase();
    if (!supabase) return;
    await Promise.all(
      ordered
        .filter((photo, i) => photos.find((x) => x.id === photo.id)?.position !== i)
        .map((photo) => supabase.from("listing_photos").update({ position: photo.position }).eq("id", photo.id)),
    );
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= photos.length || from === to) return;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    void persistOrder(next);
  }

  async function remove(photo: ListingPhoto) {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]);
    await supabase.from("listing_photos").delete().eq("id", photo.id);
    void persistOrder(photos.filter((x) => x.id !== photo.id));
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void upload(files);
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file && replacing) void replace(replacing, file);
          setReplacing(null);
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={progress !== null || photos.length >= MAX_PHOTOS}
        onDragOver={(e) => {
          if (![...e.dataTransfer.types].includes("Files")) return;
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          if (![...e.dataTransfer.types].includes("Files")) return;
          e.preventDefault();
          setDropActive(false);
          const files = [...e.dataTransfer.files];
          if (files.length && progress === null) void upload(files);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors hover:border-blue/50 hover:bg-blue-tint disabled:cursor-not-allowed disabled:opacity-60",
          dropActive ? "border-blue bg-blue-tint" : "border-line bg-paper",
        )}
      >
        <IconImage className="h-7 w-7 text-blue" />
        <span className="text-[15px] font-semibold text-ink">
          {progress ? p.uploading.replace("{done}", String(progress.done)).replace("{total}", String(progress.total)) : p.add}
        </span>
        <span className="text-[13px] text-muted">{p.hint.replace("{max}", String(MAX_PHOTOS))}</span>
        <span className="hidden text-[13px] font-medium text-blue sm:block">{p.drop}</span>
      </button>

      {errors.length > 0 && (
        <div className="mt-4">
          <Notice>
            <ul className="space-y-1">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Notice>
        </div>
      )}

      {photos.length > 0 && (
        <>
          <p className="mt-5 mb-3 text-[13px] text-muted">
            {p.count.replace("{n}", String(photos.length)).replace("{max}", String(MAX_PHOTOS))} · {p.reorderHint}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo, i) => (
              <li
                key={photo.id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIndex(i);
                }}
                onDragLeave={() => setOverIndex((o) => (o === i ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null) move(dragIndex, i);
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={cn(
                  "group relative overflow-hidden rounded-xl border bg-white transition-[box-shadow,opacity,border-color]",
                  i === 0 ? "border-blue ring-2 ring-blue/25" : "border-line",
                  dragIndex === i && "opacity-50",
                  overIndex === i && dragIndex !== i && "border-blue ring-2 ring-blue/40",
                )}
              >
                <span className="block aspect-[4/3] cursor-grab bg-paper-deep active:cursor-grabbing">
                  {photo.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.url} alt={p.alt.replace("{n}", String(i + 1))} className="h-full w-full object-cover" draggable={false} />
                  )}
                </span>
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-blue px-2 py-0.5 text-[11px] font-bold text-white">
                    {p.main}
                  </span>
                )}
                <div className="flex items-center gap-1 border-t border-line p-1.5">
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={p.moveLeft} className="rounded-lg p-2 text-muted hover:bg-paper-deep hover:text-ink disabled:opacity-30">
                    <IconChevron className="h-4 w-4 rotate-180" />
                  </button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === photos.length - 1} aria-label={p.moveRight} className="rounded-lg p-2 text-muted hover:bg-paper-deep hover:text-ink disabled:opacity-30">
                    <IconChevron className="h-4 w-4" />
                  </button>
                  {i !== 0 && (
                    <button type="button" onClick={() => move(i, 0)} className="truncate rounded-lg px-2 py-1.5 text-[12px] font-semibold text-blue hover:bg-blue-tint">
                      {p.makeMain}
                    </button>
                  )}
                  <span className="flex-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setReplacing(photo);
                      replaceInput.current?.click();
                    }}
                    disabled={progress !== null}
                    aria-label={p.replace}
                    title={p.replace}
                    className="rounded-lg p-2 text-muted hover:bg-paper-deep hover:text-ink disabled:opacity-30"
                  >
                    <IconImage className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => remove(photo)} aria-label={p.remove} className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-700">
                    <IconTrash className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
