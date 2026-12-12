import { useEffect, useRef, useState } from "react";

/**
 * ImageOptimizer — Avyron Products (avyron.ro/produse)
 * Redimensionează și convertește imaginile în WebP direct în browser, cu
 * canvas. Util înainte de a urca poze de client pe site: arată câți kilobiți
 * s-au dus și descarcă rezultatul. Fișierele nu pleacă nicăieri.
 * Licență: utilizare nelimitată în proiecte proprii și ale clienților.
 */

type Result = { name: string; before: number; after: number; url: string; width: number; height: number };

const kb = (bytes: number) => `${Math.round(bytes / 102.4) / 10} kB`;

async function loadWebpEncoder() {
  const [{ default: createEncoder }, { default: wasmUrl }, { defaultOptions }] = await Promise.all([
    import("@jsquash/webp/codec/enc/webp_enc.js"),
    import("@jsquash/webp/codec/enc/webp_enc.wasm?url"),
    import("@jsquash/webp/meta.js"),
  ]);
  return { codec: await createEncoder({ locateFile: () => wasmUrl }), defaultOptions };
}
let encoder: ReturnType<typeof loadWebpEncoder> | undefined;

async function encodeWebp(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, quality: number) {
  const native = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
  if (native?.type === "image/webp") return native;
  encoder ??= loadWebpEncoder().catch(error => { encoder = undefined; throw error; });
  const { codec, defaultOptions } = await encoder;
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height);
  const bytes = codec.encode(pixels.data, width, height, { ...defaultOptions, quality: quality * 100 });
  return bytes ? new Blob([new Uint8Array(bytes)], { type: "image/webp" }) : null;
}

export function ImageOptimizer({ lang = "ro", maxWidth = 1600, quality = 0.82 }: { lang?: "ro" | "en"; maxWidth?: number; quality?: number }) {
  const [items, setItems] = useState<Result[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const batch = useRef({ generation: 0 });
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const currentUrls = urls.current;
    const active = batch.current;
    return () => {
      active.generation++;
      for (const url of currentUrls) URL.revokeObjectURL(url);
      currentUrls.clear();
    };
  }, []);

  const convert = async (file: File) => {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, maxWidth / bitmap.width);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await encodeWebp(canvas, context, quality);
      if (!blob || blob.type !== "image/webp") return null;
      return { blob, name: file.name.replace(/(\.[^.]+)?$/, ".webp"), before: file.size, after: blob.size, width, height };
    } finally {
      bitmap.close();
    }
  };

  const handle = async (files: FileList | null) => {
    if (!files?.length) return;
    const generation = ++batch.current.generation;
    setBusy(true);
    setFailed(false);
    setItems([]);
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current.clear();
    const done: Result[] = [];
    for (const file of [...files].slice(0, 8)) {
      if (!file.type.startsWith("image/")) continue;
      const converted = await convert(file).catch(() => null);
      if (batch.current.generation !== generation) return;
      if (converted) {
        const { blob, ...metadata } = converted;
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        done.push({ ...metadata, url });
      }
    }
    setFailed(done.length < Math.min(files.length, 8));
    setItems(done);
    setBusy(false);
  };

  const saved = items.reduce((sum, item) => sum + (item.before - item.after), 0);

  return (
    <div style={{ display: "grid", gap: 10, color: "#fff", width: "100%" }}>
      <label className="focus-within:outline focus-within:outline-2"
        style={{
          display: "grid",
          placeItems: "center",
          padding: "1rem",
          borderRadius: 14,
          border: "1.5px dashed rgba(255,255,255,.2)",
          background: "rgba(255,255,255,.03)",
          fontSize: 12.5,
          cursor: "pointer",
        }}
      >
        {busy ? (lang === "en" ? "Converting…" : "Se convertește…") : `${lang === "en" ? "Choose images" : "Alege imagini"} — max. ${maxWidth}px, WebP ${Math.round(quality * 100)}%`}
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(event) => void handle(event.target.files)} />
      </label>

      {failed && <p role="status">{(lang === "en" ? "Some files could not be converted to WebP." : "Unele fișiere nu au putut fi convertite în WebP.")}</p>}
      {items.length > 0 && (
        <>
          <p style={{ margin: 0, fontSize: 12, color: "#a3e635" }}>
            {items.length} {(lang === "en" ? "images · saved" : "imagini · economisit")} {kb(saved)}
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {items.map((item) => (
              <li key={item.url} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, background: "rgba(255,255,255,.05)", borderRadius: 10, padding: ".4rem .6rem" }}>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</span>
                <span style={{ color: "rgba(255,255,255,.5)" }}>
                  {item.width}×{item.height}
                </span>
                <span>
                  {kb(item.before)} → {kb(item.after)}
                </span>
                <a href={item.url} download={item.name} style={{ color: "#22d3ee" }}>
                  {(lang === "en" ? "Download" : "Descarcă")}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default ImageOptimizer;
