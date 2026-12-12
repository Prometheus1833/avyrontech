import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cfAuth } from "@/lib/cfAuth";
import { cardBackgroundLimit } from "@/shared/cardTemplates";

async function printableBackground(source: string) {
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(source)) throw Error("Invalid image");
  const img = new Image();
  img.src = source;
  await img.decode();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw Error("Image conversion unavailable");
  for (const size of [512, 384, 256, 192]) {
    canvas.width = canvas.height = size;
    context.drawImage(img, 0, 0, size, size);
    const jpeg = canvas.toDataURL("image/jpeg", .72);
    if (jpeg.startsWith("data:image/jpeg;base64,") && jpeg.length <= cardBackgroundLimit) return jpeg;
  }
  throw Error("Image exceeds print design limit");
}

export default function CardBackground({ ro, applied, onApply }: {
  ro: boolean; applied: boolean; onApply: (image: string) => void;
}) {
  const { user, loading } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function generate() {
    setBusy(true);
    setStatus("");
    try {
      const result = await cfAuth.request<{ image: string }>("/api/studio/example-idea", {
        method: "POST", body: JSON.stringify({ service: "carte-de-vizita", lang: ro ? "ro" : "en", format: "image", backgroundPrompt: prompt.trim() }),
      });
      onApply(await printableBackground(result.image));
      setStatus(ro ? "Fundalul a fost aplicat pe ambele fețe." : "Background applied to both sides.");
    } catch (error) {
      const code = (error as {status?: number}).status;
      const message = code === 402 ? ["Generarea de imagini este inclusă în planurile Pro și Studio.", "Image generation requires Pro or Studio."]
        : code === 403 ? ["Confirmă adresa de e-mail pentru a genera imagini.", "Verify your email address to generate images."]
        : code === 429 ? ["Limita de generare a fost atinsă. Încearcă mai târziu.", "Generation limit reached. Try again later."]
        : ["Fundalul nu a putut fi generat. Poți încerca din nou.", "Could not generate the background. Please try again."];
      setStatus(message[ro ? 0 : 1]);
    } finally { setBusy(false); }
  }
  return <div className="grid gap-1">
    <label htmlFor="card-background" className="font-medium">{ro ? "Fundal cu AI" : "AI background"} <small className="font-normal text-muted-foreground">· Pro / Studio</small></label>
    <div className="flex flex-wrap gap-2">
      <input id="card-background" className="min-h-11 min-w-0 flex-[1_1_12rem] rounded-lg border bg-background px-3 text-base" maxLength={200} value={prompt}
        placeholder={ro ? "Ex. relief 3D, cupru pe albastru nocturn" : "E.g. 3D relief, copper on midnight blue"}
        onChange={event => setPrompt(event.target.value)} />
      {user ? <button type="button" className="min-h-11 rounded-lg border px-3 font-semibold disabled:opacity-50" disabled={busy || prompt.trim().length < 3} onClick={generate}>
        {busy ? (ro ? "Se generează…" : "Generating…") : ro ? "Generează" : "Generate"}
      </button> : !loading && <Link className="inline-flex min-h-11 items-center rounded-lg border px-3 font-semibold" to="/auth">{ro ? "Intră în cont" : "Sign in"}</Link>}
      {applied && <button type="button" disabled={busy} className="min-h-11 underline" onClick={() => { onApply(""); setStatus(""); }}>{ro ? "Elimină fundalul" : "Remove background"}</button>}
    </div>
    <span role="status" className="text-sm text-muted-foreground empty:hidden">{status}</span>
  </div>;
}
