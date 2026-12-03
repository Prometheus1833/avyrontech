import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { checkoutRequest } from "./api";

export default function OfferCode({ guest }: { guest: boolean }) {
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const navigate = useNavigate(),
    lock = useRef(false);
  async function open(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await checkoutRequest<{
        orderId: string;
        token: string | null;
      }>(true, "/offer-code", { code: code.trim() });
      const path = "/checkout?order=" + encodeURIComponent(data.orderId);
      if (data.token)
        sessionStorage.setItem("avy.order." + data.orderId, data.token);
      if (guest && !data.token) navigate("/auth", { state: { from: path } });
      else navigate(path);
    } catch {
      setError(
        "Oferta nu a putut fi deschisă. Verifică dacă ai copiat codul complet sau reîncearcă.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <details className="ck-private">
      <summary>Ai un cod de ofertă de la echipa AVYRON?</summary>
      <form onSubmit={open} className="ck-code">
        <label>
          Codul ofertei private
          <input
            required
            maxLength={48}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            placeholder="AVY-…"
            onChange={(e) => {
              setCode(e.target.value);
              setError("");
            }}
          />
        </label>
        <button disabled={busy || !code.trim()}>
          {busy ? "Se deschide…" : "Deschide oferta"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
