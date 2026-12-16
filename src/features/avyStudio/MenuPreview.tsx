import { useMemo, useState, useRef, type CSSProperties } from "react";
import { menuPrintPages } from "@/shared/menuArtwork";
import { menuFormats, isMenuFormat } from "@/shared/menuFormats";
import { menuText } from "@/shared/menuComposition";
import "./menuPreview.css";

export default function MenuPreview({
  fields,
  en,
}: {
  fields: Record<string, string>;
  en: boolean;
}) {
  const [angle, setAngle] = useState(-14);
  const [page, setPage] = useState(0);
  const pages = useMemo(() => menuPrintPages(fields, en), [fields, en]);
  const index = Math.min(page, pages.length - 1);
  const format = isMenuFormat(fields.menuFormat) ? fields.menuFormat : "sheet";
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const book = format === "book";
  const front = pages.findIndex(entry => entry.kind === "front");
  const back = pages.findIndex(entry => entry.kind === "back");
  const title = fields.name || (en ? "Your menu" : "Meniul tău");
  const [, , w, h] = menuFormats[format];
  const pageLabel = (i: number) => pages[i].kind === "front" ? (en ? "Front cover" : "Copertă față")
    : pages[i].kind === "back" ? (en ? "Back cover" : "Copertă verso")
    : (en ? "Content page" : "Pagină de conținut") + " " + (i + (front >= 0 ? 0 : 1));
  const art = (i: number) => (
    <img
      width={w}
      height={h}
      draggable={false}
      src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(pages[i].svg)}
      alt={title + " · " + pageLabel(i)}
    />
  );
  return (
    <aside
      id="menu-preview"
      tabIndex={-1}
      aria-label={en ? "Preview" : "Previzualizare"}
      className="min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border bg-card lg:sticky lg:top-24"
    >
      <div
        className="menu-stage"
        data-format={format}
        data-menu-page={pages[index].kind}
        data-menu-side={Math.abs(angle) > 90 ? "back" : "front"}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, angle };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            setAngle(
              Math.round(
                ((((drag.current.angle +
                  (e.clientX - drag.current.x) * 0.8 +
                  540) %
                  360) +
                  360) %
                  360) -
                  180,
              ),
            );
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div
          className="menu-object"
          style={
            { "--angle": angle + "deg", "--ratio": w / h } as CSSProperties
          }
        >
          {book && pages[index].kind === "content" && front >= 0 && (
            <div className="menu-leaf">
              <div className="menu-leaf-inside">
                {art(Math.max(0, index - 1))}
              </div>
              <div className="menu-leaf-cover">{art(front)}</div>
            </div>
          )}
          <div className="menu-face">{art(index)}</div>
          <div className="menu-back">
            {format === "stand" ? art(index) : book && back >= 0 ? art(back) : book && front >= 0 ? art(front) : null}
          </div>
          {format === "banner" && (
            <>
              <div className="menu-pole" />
              <div className="menu-foot" />
            </>
          )}
        </div>
      </div>
      <div className="grid gap-2 p-4">
        <h3 className="font-semibold">{title}</h3>
        <span className="text-sm text-muted-foreground">
          {menuFormats[format][en ? 1 : 0]} · {w} × {h} mm
        </span>
        <label className="flex items-center gap-3 text-sm">
          {en ? "Rotate" : "Rotește"}{" "}
          <input
            className="min-h-11 min-w-0 flex-1 accent-primary"
            type="range"
            min="-180"
            max="180"
            value={angle}
            onChange={(e) => setAngle(+e.target.value)}
          />
          <output className="w-10 text-right">{angle}°</output>
        </label>
        {pages.length > 1 && (
          <label>
            {en ? "Page" : "Pagina"}{" "}
            <select
              className="min-h-11 rounded-lg border bg-background px-2"
              value={index}
              onChange={(e) => setPage(+e.target.value)}
            >
              {pages.map((_, i) => (
                <option key={i} value={i}>{pageLabel(i)}</option>
              ))}
            </select>
          </label>
        )}
        <p className="sr-only">{menuText(fields, en)}</p>
      </div>
    </aside>
  );
}
