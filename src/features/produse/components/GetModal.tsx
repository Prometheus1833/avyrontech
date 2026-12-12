import {useFreeExport} from "@/features/avyStudio/freeExportContext";
import RegistrySetup from "./RegistrySetup";
import { produseApi } from "@/lib/produseApi";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import { usePricedLogoItem } from "../lib/useLogoPrice";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Check, Copy, Lock, MessageCircle, ShoppingCart, X } from "lucide-react";
import type { Lang } from "@/i18n/translations";
import { ACCESS_LABEL } from "../data/taxonomy";
import type { CatalogItem, PropValues } from "../data/types";
import { priceLabel } from "../lib/item";
import { guidePath, homePath } from "../lib/paths";
import { store } from "../lib/store";
import { bucketOf, remainingLabel, useProduseAccount } from "../lib/account";
import { hasSource, registryConfig, sourceFor } from "../lib/source";
import { CopyButton } from "./Primitives";

/**
 * „Obține produsul” — un singur loc pentru toate căile de instalare:
 * CLI (bun/npm/yarn/pnpm), codul sursă, MCP pentru asistenții AI, promptul
 * gata scris și ghidul. Produsele premium arată ce se deblochează cu un
 * parteneriat sau cu o cumpărare separată, fără să livreze codul.
 */

const PMS = [
  { id: "bun", cmd: (url: string) => `bunx --bun shadcn@latest add ${url}` },
  { id: "npm", cmd: (url: string) => `npx shadcn@latest add ${url}` },
  { id: "pnpm", cmd: (url: string) => `pnpm dlx shadcn@latest add ${url}` },
  { id: "yarn", cmd: (url: string) => `yarn dlx shadcn@latest add ${url}` },
] as const;

type Tab = "cli" | "code" | "mcp" | "prompt";

export default function GetModal({
  item:sourceItem,
  values,
  lang,
  open,
  onClose,
}: {
  item: CatalogItem;
  values: PropValues;
  lang: Lang;
  open: boolean;
  onClose: () => void;
}) {
  const item=usePricedLogoItem(sourceItem);
  const ro = lang === "ro";
  const [tab, setTab] = useState<Tab>("cli");
  const [pm, setPm] = useState<(typeof PMS)[number]["id"]>("npm");
  const [source, setSource] = useState<string | null>(null);
  const [inCart, setInCart] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const account = useProduseAccount();
  const exportFile = useFreeExport();
  const installable = hasSource(item.slug);
  const registryUrl = `@avyron/${item.slug}`;
  const owned = account.state?.purchases.includes(item.slug) ?? false;
  const entitled = owned || account.state?.plan === "studio" || (account.state?.plan === "pro" && item.access === "pro");
  const locked = item.access !== "free" && !entitled;
  const needsAccount = item.access === "free" && account.signedIn !== true;

  /**
   * Fiecare obținere e anunțată serverului: el ține contorul zilnic, nu
   * browserul.
   */
  const report = async (channel: "cli" | "code" | "mcp" | "prompt") => {
    store.markCopied(item.slug);
    const result = await account.copy(item.slug, channel);
    if (!result) return;
    if (result.ok) {
      setNotice(remainingLabel(account.state, bucketOf(item), ro));
      return;
    }
    if (result.code === "daily_limit_reached") {
      setNotice(
        ro
          ? "Ai atins limita de azi a parteneriatului. Se resetează la miezul nopții, ora României."
          : "You have reached today's partnership limit. It resets at midnight, Romanian time.",
      );
      return;
    }
    if (result.code === "upgrade_required") {
      setNotice(ro ? "Produsul cere un parteneriat superior sau cumpărare separată." : "This product needs a higher partnership or a separate purchase.");
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== "code" || needsAccount || item.access !== "free") return;
    let active = true;
    setSource(null);
    const failed = () => { if (active) setNotice(ro ? "Sursa nu este disponibilă pentru acest cont." : "Source is unavailable for this account."); };
    void sourceFor(item.slug).then(value => { if (active && value) setSource(value); else failed(); }, failed);
    return () => { active = false; };
  }, [open, tab, needsAccount, item.slug, item.access, ro]);

  const prompt = useMemo(
    () =>
      ro
        ? `Adaugă în proiectul meu componenta „${item.name.ro}” din biblioteca Avyron Products (${registryUrl}).
Context: ${item.short.ro}
Tehnologii: ${item.tech.join(", ")}.
Setări dorite: ${JSON.stringify(values)}.
Respectă structura proiectului meu, folosește TypeScript și nu adăuga dependențe în afara: ${(item.deps ?? ["react"]).join(", ")}.`
        : `Add the “${item.name.en}” component from the Avyron Products library (${registryUrl}) to my project.
Context: ${item.short.en}
Technologies: ${item.tech.join(", ")}.
Desired settings: ${JSON.stringify(values)}.
Follow my project structure, use TypeScript and add no dependencies beyond: ${(item.deps ?? ["react"]).join(", ")}.`,
    [item, values, ro, registryUrl],
  );

  const mcpSnippet = registryConfig;

  if (!open) return null;

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "cli", label: "CLI" },
    { id: "code", label: ro ? "Cod" : "Code" },
    { id: "mcp", label: "MCP" },
    { id: "prompt", label: ro ? "Prompt AI" : "AI prompt" },
  ];

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={ro ? "Obține produsul" : "Get the product"} onClick={onClose}>
      <div className="pa-glass pa-edge max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="pa-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{ro ? "Obține produsul" : "Get the product"}</p>
            <h2 className="mt-1 font-display text-lg font-bold text-foreground">{item.name[lang]}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={ro ? "Închide" : "Close"} className="rounded-full p-1.5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {!needsAccount && !locked && item.access==="free" && installable && <div className="mt-4 flex gap-1 rounded-xl bg-foreground/[0.05] p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`flex-1 rounded-lg px-2 py-1.5 text-[12px] font-semibold transition ${tab === t.id ? "bg-gradient-to-br from-brand to-brand-2 text-white" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t.label}
            </button>
          ))}
        </div>}

        {notice && (
          <p className="mt-3 rounded-xl border border-brand/25 bg-brand/[0.07] px-3 py-2 text-[11.5px] text-foreground" role="status">
            {notice}
          </p>
        )}

        {needsAccount ? <Link className="mt-4 inline-block rounded-lg border px-4 py-2" to="/auth?tab=register" state={{from:location.pathname}}>{ro?"Intră în cont sau înregistrează-te pentru acces gratuit":"Sign in or register for free access"}</Link> : locked ? (
          <div className="mt-4 rounded-2xl border border-brand/25 bg-brand/[0.07] p-4">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Lock className="size-4 text-brand" aria-hidden />
              {ro ? `Produs ${ACCESS_LABEL[item.access].ro}` : `${ACCESS_LABEL[item.access].en} product`}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {ro
                ? "Îl deblochezi cu un parteneriat AVY sau îl cumperi separat, cu licență pe viață și actualizări incluse."
                : "Unlock it with an AVY partnership, or buy it separately with a lifetime licence and updates included."}
            </p>
            {account.signedIn !== true && <GuestDigitalPurchase key={item.slug} item={item.slug} lang={lang}/>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`${homePath(lang)}#parteneriate`} onClick={onClose} className="rounded-full bg-gradient-to-br from-brand to-brand-2 px-3.5 py-2 text-xs font-semibold text-white" data-ripple>
                {ro ? "Vezi parteneriatele" : "See partnerships"}
              </a>
              {item.priceRon && (
                <button
                  type="button"
                  onClick={() => {
                    store.addToCart({ kind: "item", slug: item.slug }, item.name[lang]);
                    setInCart(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3.5 py-2 text-xs font-semibold text-foreground"
                >
                  {inCart ? <Check className="size-3.5" aria-hidden /> : <ShoppingCart className="size-3.5" aria-hidden />}
                  {inCart ? (ro ? "În coș" : "In cart") : `${ro ? "Cumpără" : "Buy"} — ${priceLabel(item, lang)|| (ro?"preț la checkout":"price at checkout")}`}
                </button>
              )}
            </div>
            {item.type === "tool" && inCart && <Link to="/checkout" className="mt-3 inline-flex rounded-full border px-4 py-2 text-sm" onClick={onClose}>{ro ? "Deschide coșul" : "Open cart"}</Link>}
            <p className="mt-3 text-[11px] text-muted-foreground/80">
              {ro ? "Pentru comenzi asistate, echipa confirmă disponibilitatea și modalitatea de livrare." : "For assisted orders, our team confirms availability and delivery."}
            </p>
          </div>
        ) : item.access==="free" && !installable ? <div className="mt-4">
          {item.slug==="particle-lab" ? <a href="#product-preview" onClick={onClose} className="underline">{ro?"Configurează particulele și exportă PNG, JSON sau codul":"Configure particles and export PNG, JSON or code"}</a> :
            <button type="button" className="rounded-lg border px-4 py-2" onClick={async()=>{
              try {
                const access=await account.copy(item.slug,"code");
                if(!access?.ok) {setNotice(ro?"Verifică accesul și limita zilnică a contului.":"Check account access and daily limits.");return;}
                const {libraryFile}=await import("../lib/libraryFiles");
                const file=libraryFile(item.slug,ro);
                onClose();
                exportFile(file.name,file);
              } catch {setNotice(ro?"Fișierul nu a putut fi pregătit.":"The file could not be prepared.");}
            }}>{item.slug==="kit-monograme"?(ro?"Descarcă cele 48 de simboluri SVG (ZIP)":"Download 48 SVG symbols (ZIP)"):(ro?"Descarcă documentul editabil (Markdown)":"Download editable document (Markdown)")}</button>}
        </div> : item.access !== "free" ? <button className="mt-4 rounded-lg border px-4 py-2" onClick={()=>void produseApi.download(item.slug).catch(()=>setNotice(ro?"Pachetul este indisponibil.":"Package unavailable."))}>{ro?"Descarcă pachetul":"Download package"}</button> : (
          <div className="mt-4">
            {(tab==="cli" || tab==="mcp") && <RegistrySetup ro={ro}/>}
            {tab === "cli" && (
              <>
                <div className="flex gap-1">
                  {PMS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPm(p.id)}
                      aria-pressed={pm === p.id}
                      className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition ${pm === p.id ? "bg-foreground/15 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      {p.id}
                    </button>
                  ))}
                </div>
                <pre className="pa-mono mt-2 overflow-x-auto rounded-xl border border-foreground/10 bg-black/40 p-3 text-[11.5px] text-foreground">
                  {PMS.find((p) => p.id === pm)!.cmd(registryUrl)}
                </pre>
                <CopyButton
                  value={PMS.find((p) => p.id === pm)!.cmd(registryUrl)}
                  label={ro ? "Copiază comanda" : "Copy the command"}
                  copiedLabel={ro ? "Copiat" : "Copied"}
                  onCopied={() => void report("cli")}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-brand to-brand-2 px-3.5 py-2 text-xs font-semibold text-white"
                />
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {ro
                    ? "Copiază configurația din fila MCP în components.json înainte de prima instalare."
                    : "Copy the configuration from the MCP tab into components.json before your first install."}
                </p>
              </>
            )}

            {tab === "code" && (
              <>
                <pre className="pa-mono max-h-[38vh] overflow-auto rounded-xl border border-foreground/10 bg-black/40 p-3 text-[11px] leading-relaxed text-foreground">
                  {source ?? (ro ? "Se încarcă sursa…" : "Loading source…")}
                </pre>
                {source && (
                  <CopyButton
                    value={source}
                    label={ro ? "Copiază codul" : "Copy the code"}
                    copiedLabel={ro ? "Copiat" : "Copied"}
                    onCopied={() => void report("code")}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-brand to-brand-2 px-3.5 py-2 text-xs font-semibold text-white"
                  />
                )}
              </>
            )}

            {tab === "mcp" && (
              <>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {ro
                    ? "Adaugă registrul Avyron în components.json și asistentul tău (Claude, Cursor, Copilot) poate cere produsele direct, pe nume."
                    : "Add the Avyron registry to components.json and your assistant (Claude, Cursor, Copilot) can pull products by name."}
                </p>
                <pre className="pa-mono mt-2 overflow-x-auto rounded-xl border border-foreground/10 bg-black/40 p-3 text-[11px] text-foreground">{mcpSnippet}</pre>
                <CopyButton value={mcpSnippet} label={ro ? "Copiază configurația" : "Copy the config"} copiedLabel={ro ? "Copiat" : "Copied"} className="mt-2 inline-flex rounded-full border border-foreground/15 px-3.5 py-2 text-xs font-semibold text-foreground" />
              </>
            )}

            {tab === "prompt" && (
              <>
                <pre className="pa-mono max-h-[32vh] overflow-auto whitespace-pre-wrap rounded-xl border border-foreground/10 bg-black/40 p-3 text-[11px] leading-relaxed text-foreground">{prompt}</pre>
                <CopyButton value={prompt} label={ro ? "Copiază promptul" : "Copy the prompt"} copiedLabel={ro ? "Copiat" : "Copied"} className="mt-2 inline-flex rounded-full bg-gradient-to-br from-brand to-brand-2 px-3.5 py-2 text-xs font-semibold text-white" />
              </>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-foreground/10 pt-3 text-xs">
          <Link to={guidePath(lang, "instalare")} onClick={onClose} className="inline-flex items-center gap-1.5 text-muted-foreground underline underline-offset-4 hover:text-foreground">
            <BookOpen className="size-3.5" aria-hidden />
            {ro ? "Citește ghidul" : "Read the guide"}
          </Link>
          <a
            href={`https://wa.me/40734605055?text=${encodeURIComponent(ro ? `Salut! Am nevoie de ajutor cu produsul „${item.name.ro}” din Produse Avyron.` : `Hi! I need help with the “${item.name.en}” product from Avyron Products.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            <MessageCircle className="size-3.5" aria-hidden />
            {ro ? "Nu știi să-l implementezi? Scrie-ne" : "Not sure how to implement it? Message us"}
          </a>
          <span className="pa-mono ml-auto inline-flex items-center gap-1 text-[10.5px] text-muted-foreground/70">
            <Copy className="size-3" aria-hidden />
            {ro ? "o copiere / zi per produs" : "one copy / day per product"}
          </span>
        </div>
      </div>
    </div>
  );
}
