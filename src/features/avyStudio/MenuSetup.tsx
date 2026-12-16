import {
  menuActivities,
  menuModels,
  menuModelFields,
  type MenuActivity,
} from "@/shared/menuModels";
import { menuFormats } from "@/shared/menuFormats";

export default function MenuSetup({
  fields,
  onChange,
  en,
}: {
  fields: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  en: boolean;
}) {
  const language = en ? 1 : 0;
  const activity = (
    Object.prototype.hasOwnProperty.call(menuActivities, fields.menuActivity)
      ? fields.menuActivity
      : "dining"
  ) as MenuActivity;
  const form = "purchase-meniu-digital";
  const control =
    "min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base";
  const qr = fields.menuQr !== undefined;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          {en ? "Activity" : "Activitate"}
          <select
            className={control}
            form={form}
            name="menuActivity"
            value={activity}
            onChange={(event) =>
              onChange({
                ...fields,
                menuActivity: event.target.value,
                menuModel: "",
              })
            }
          >
            {Object.entries(menuActivities).map(([id, title]) => (
              <option key={id} value={id}>
                {title[language]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Model
          <select
            className={control}
            form={form}
            name="menuModel"
            value={fields.menuModel ?? ""}
            onChange={(event) => {
              const i = event.target.value;
              const next = { ...fields, ...menuModelFields(activity, Number(i), en) };
              delete next.menuComposition;
              onChange(next);
            }}
          >
            <option value="" disabled>
              {en ? "Choose a model" : "Alege un model"}
            </option>
            {menuModels[activity].map((model, i) => (
              <option key={i} value={i}>
                {model[en ? "en" : "ro"]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {en
          ? "Choosing a model replaces the title, items and sample prices. You can edit each one."
          : "Modelul ales înlocuiește titlul, pozițiile și prețurile de exemplu. Le poți edita pe toate."}
      </p>
      <label className="grid gap-1">
        {en ? "Display format" : "Format de prezentare"}
        <select
          className={control}
          form={form}
          name="menuFormat"
          value={fields.menuFormat || "sheet"}
          onChange={(event) =>
            onChange({ ...fields, menuFormat: event.target.value })
          }
        >
          {Object.entries(menuFormats).map(([id, title]) => (
            <option key={id} value={id}>
              {title[language]} · {title[2]} × {title[3]} mm
            </option>
          ))}
        </select>
      </label>
      <div className="rounded-xl border px-3">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={qr}
            onChange={(event) => {
              const next = { ...fields };
              if (event.target.checked) next.menuQr = "";
              else delete next.menuQr;
              onChange(next);
            }}
          />
          {en ? "Add a QR code" : "Adaugă un cod QR"}
        </label>
        {qr && (
          <label className="mb-3 grid gap-1 text-sm">
            {en ? "What should scanning show?" : "Ce să afișeze la scanare?"}
            <input
              className={control}
              name="menuQr"
              form={form}
              required
              pattern={".*\\S.*"}
              value={fields.menuQr}
              maxLength={128}
              placeholder={
                en
                  ? "Booking URL, Wi-Fi details or a short message"
                  : "Link de rezervare, detalii Wi-Fi sau un mesaj scurt"
              }
              onChange={(e) => onChange({ ...fields, menuQr: e.target.value })}
            />
          </label>
        )}
      </div>
    </>
  );
}
