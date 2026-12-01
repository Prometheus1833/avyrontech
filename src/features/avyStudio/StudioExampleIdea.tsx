import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cfAuth } from "@/lib/cfAuth";
import {
  studioIdeaLimits as caps,
  studioImageLimits as images,
} from "@/shared/studioIdeaLimits";

export default function StudioExampleIdea({
  service,
  lang,
}: {
  service: string;
  lang: "ro" | "en";
}) {
  const { user, loading } = useAuth();
  const ro = lang === "ro";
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
        { method: "POST", body: JSON.stringify({ service, lang, format }) },
      );
      if (result.image) setImage(result.image);
      setMessage(
        result.idea ??
          (ro ? "Exemplu vizual generat cu AI" : "AI-generated visual example"),
      );
    } catch (error) {
      const status = (error as { status?: number })?.status;
      setMessage(
        status === 402
          ? ro
            ? "Exemplele vizuale sunt disponibile cu planurile Pro și Studio."
            : "Visual examples are available on Pro and Studio plans."
          : status === 429
            ? ro
              ? "Bugetul zilnic disponibil a fost atins. Revino după 00:00 UTC."
              : "The available daily budget has been reached. Try again after 00:00 UTC."
            : status === 403
              ? ro
                ? "Confirmă adresa de e-mail pentru a crea exemple."
                : "Verify your email address to create examples."
              : ro
                ? "Generatorul este momentan indisponibil. Poți folosi exemplul de proiect de mai sus."
                : "The generator is currently unavailable. You can use the project example above.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-4 rounded-xl border bg-card px-5">
      <summary className="cursor-pointer py-3 font-semibold">
        {ro
          ? "Explorează o idee de proiect cu AI"
          : "Explore a project idea with AI"}
      </summary>
      <p className="mb-3 max-w-2xl text-sm text-muted-foreground">
        {ro
          ? "Primești un exemplu scris pentru acest serviciu. Generatorul folosește doar categoria aleasă."
          : "Get a written example for this service. The generator uses only the selected category."}{" "}
        {ro
          ? "Exemple scrise pe zi, împărțite între servicii"
          : "Daily written examples shared across services"}{" "}
        · Free {caps.free} · Pro {caps.pro} · Studio {caps.studio}.{" "}
        {ro ? "Imagini AI pe zi" : "AI images per day"} · Pro {images.pro} ·
        Studio {images.studio}.
      </p>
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
                  ? "Creează un exemplu cu AI"
                  : "Generate an example with AI"}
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
              ? "Autentifică-te pentru un exemplu AI"
              : "Sign in to generate an AI example"}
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
      <p role="status" className="mb-3 max-w-2xl whitespace-pre-line">
        {message}
      </p>
    </details>
  );
}
