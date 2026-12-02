import { useState } from "react";
import { studioDirections } from "@/shared/studioCreativeDirection";
import { useFreeExport } from "./freeExportContext";
import type { StudioDivision } from "./registry";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cfAuth } from "@/lib/cfAuth";
import {
  studioIdeaLimits as caps,
  studioImageLimits as images,
} from "@/shared/studioIdeaLimits";

export default function StudioExampleIdea({
  service, division,
  lang,
}: {
  service: string;
  division: StudioDivision;
  lang: "ro" | "en";
}) {
  const { user, loading } = useAuth();
  const ro = lang === "ro";
  const choices = Object.entries(studioDirections[division]);
  const [direction, setDirection] = useState(choices[0][0]);
  const exportFile = useFreeExport();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [image, setImage] = useState("");
  async function generate(format: "text" | "image") {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setImage("");
    try {
      const result = await cfAuth.request<{ idea?: string; image?: string }>(
        "/api/studio/example-idea",
        { method: "POST", body: JSON.stringify({ service, lang, format, direction }) },
      );
      if (result.image) setImage(result.image);
      setMessage(
        result.idea ??
          (ro ? "Imaginea ta este gata." : "Your image is ready."),
      );
    } catch (error) {
      const status = (error as { status?: number })?.status;
      setMessage(
        status === 402
          ? ro
            ? "Poți genera imagini cu planul Pro sau Studio."
            : "Image generation is available on Pro and Studio plans."
          : status === 429
            ? ro
              ? "Bugetul zilnic disponibil a fost atins. Revino după 00:00 UTC."
              : "The available daily budget has been reached. Try again after 00:00 UTC."
            : status === 403
              ? ro
                ? "Confirmă adresa de e-mail pentru a folosi asistentul."
                : "Verify your email address to use the assistant."
              : ro
                ? "Generatorul este momentan indisponibil. Poți continua să lucrezi în configurator."
                : "The generator is currently unavailable. You can keep working on your design.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-4 rounded-xl border bg-card px-5">
      <summary className="cursor-pointer py-3 font-semibold">
        {ro
          ? "Ai nevoie de o idee?"
          : "Need an idea?"}
      </summary>
      <p className="mb-3 max-w-2xl text-sm text-muted-foreground">
        {ro ? "AI îți sugerează de unde să începi, în funcție de serviciul ales." : "AI suggests a starting point based on the service you chose."}
      </p>
      <details className="mb-3 text-sm text-muted-foreground">
        <summary className="cursor-pointer py-2">{ro ? "Ce poți genera cu planul tău" : "What you can generate on your plan"}</summary>
        <p>{ro ? "Idei pe zi" : "Ideas per day"} · Free {caps.free} · Pro {caps.pro} · Studio {caps.studio}</p>
        <p>{ro ? "Imagini pe zi" : "Images per day"} · Pro {images.pro} · Studio {images.studio}</p>
      </details>
      {user && <label className="mb-3 grid max-w-sm gap-1 text-sm">
        {ro ? "Ce vrei să rafinezi?" : "What would you like to refine?"}
        <select disabled={busy} value={direction} onChange={event => {
          setDirection(event.target.value); setImage(""); setMessage("");
        }} className="min-h-11 rounded-lg border bg-background px-3">
          {choices.map(([key, title]) => <option key={key} value={key}>{title[ro ? 0 : 1]}</option>)}
        </select>
      </label>}
      {!loading &&
        (user ? (
          <div className="flex flex-wrap gap-3">
            <button
              className="mb-3 min-h-11 rounded-lg bg-primary px-4 font-medium text-primary-foreground"
              type="button"
              disabled={busy}
              onClick={() => generate("text")}
            >
              {busy
                ? ro
                  ? "Se generează…"
                  : "Generating…"
                : ro
                  ? "Sugerează-mi o idee"
                  : "Suggest an idea"}
            </button>
            <button
              type="button"
              className="mb-3 min-h-11 rounded-lg border px-4 font-medium"
              disabled={busy}
              onClick={() => generate("image")}
            >
              {ro
                ? "Generează o imagine · Pro / Studio"
                : "Generate an image · Pro / Studio"}
            </button>
          </div>
        ) : (
          <Link
            className="mb-3 inline-flex min-h-11 items-center underline"
            to="/auth"
          >
            {ro
              ? "Intră în cont pentru o sugestie"
              : "Sign in to get a suggestion"}
          </Link>
        ))}
      {image && (
        <img
          src={image}
          alt={
            ro
              ? "Interpretare vizuală a proiectului, generată cu AI"
              : "AI-generated visual interpretation of the project"
          }
          width={512}
          height={512}
          className="mb-3 h-auto max-w-full rounded-xl"
        />
      )}
      {image && <button type="button" className="mb-3 min-h-11 underline" onClick={async () => {
        try {
          const [header, encoded] = image.split(",");
          const mime = /^data:(image\/(?:png|jpeg|webp));base64$/.exec(header)?.[1];
          if (!mime || !encoded) throw Error();
          const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
          exportFile(service + "." + mime.split("/")[1], new Blob([bytes], {type:mime}));
        } catch { setMessage(ro ? "Imaginea nu a putut fi salvată." : "The image could not be saved."); }
      }}>{ro ? "Salvează imaginea" : "Save the image"}</button>}
      <p role="status" className="mb-3 max-w-2xl whitespace-pre-line">
        {message}
      </p>
    </details>
  );
}
