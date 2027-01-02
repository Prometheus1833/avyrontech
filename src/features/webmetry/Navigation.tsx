import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Files,
  FolderOpen,
  LogOut,
  ScanLine,
  UserRound,
  Settings,
  LifeBuoy,
  CreditCard,
  Receipt,
  Globe2,
  Mail,
  Download,
  KeyRound,
  Layers3,
  ChartNoAxesCombined,
} from "lucide-react";
import { wm, plans, type Account, type Lang } from "@/shared/webmetry";
import { Logo, Mark } from "./Brand";
import type { Text } from "./content";

export function ProfileMenu({
  t,
  acct,
  local,
  login,
  history,
  logout,
}: {
  t: Text;
  acct?: Account;
  local?: boolean;
  login: ReactNode;
  history: (projects: boolean) => void;
  logout: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const [open, set] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      ref={ref}
      className="accountMenu"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          set(false);
      }}
    >
      <button
        type="button"
        ref={toggle}
        aria-expanded={open}
        aria-controls="profile-links"
        onClick={() => set((x) => !x)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            set(true);
            requestAnimationFrame(() =>
              ref.current
                ?.querySelector<HTMLElement>(
                  ".profileLinks button,.profileLinks a",
                )
                ?.focus(),
            );
          }
        }}
      >
        <UserRound />
        {t("Cont", "Account")}
        <ChevronDown />
      </button>
      <div
        className="profileLinks"
        id="profile-links"
        hidden={!open}
        onClick={(e) => {
          if ((e.target as Element).closest("a,button")) {
            set(false);
            toggle.current?.focus();
          }
        }}
      >
        <small>
          {acct
            ? acct.pro
              ? plans[acct.pro][t("ro", "en") as Lang]
              : "Webmetry"
            : t("Cont AVYRON", "AVYRON account")}
        </small>
        {acct ? (
          <>
            <button onClick={() => history(false)}>
              <Files />
              {t("Rapoartele mele", "My reports")}
            </button>
            {acct.projects.length > 0 && (
              <button onClick={() => history(true)}>
                <FolderOpen />
                {t("Proiecte și monitorizare", "Projects and monitoring")}
              </button>
            )}
            {!local && (
              <>
                <a href={wm.account + "/profil?tab=settings"}>
                  <Settings />
                  {t("Setări și securitate", "Settings and security")}
                </a>
                <a href={wm.account + "/profil?tab=payments"}>
                  <Receipt />
                  {t("Plăți și facturi", "Payments and invoices")}
                </a>
                <a href={wm.account + "/profil?tab=subscriptions"}>
                  <CreditCard />
                  {t("Abonamente", "Subscriptions")}
                </a>
                <a href={wm.account + "/profil?tab=tickets"}>
                  <LifeBuoy />
                  {t("Suport", "Support")}
                </a>
              </>
            )}
          </>
        ) : (
          login
        )}
        <a href="#audit-scan">
          <ScanLine />
          {t("Analiză nouă", "New audit")}
        </a>
        <a href="#delivery">
          <Download />
          {t("Acces la raport", "Report access")}
        </a>
        <a href="#pricing">
          <Layers3 />
          {t("Tarife și planuri", "Plans and pricing")}
        </a>
        <a href="#guides">
          <BookOpen />
          {t("Ghiduri", "Guides")}
        </a>
        {acct && (
          <button onClick={logout}>
            <LogOut />
            {t("Ieși din cont", "Sign out")}
          </button>
        )}
      </div>
    </div>
  );
}

export function Delivery({
  t,
  test,
  email,
}: {
  t: Text;
  test?: boolean;
  email?: boolean;
}) {
  return (
    <section id="delivery" className="delivery below">
      <div>
        <small>{t("După analiză", "After the audit")}</small>
        <h2>
          {t("Cum primești raportul complet", "How to get your full report")}
        </h2>
        <p>
          {t(
            "După confirmarea plății sau deblocarea cu un credit Pro, primești dovezile, paginile afectate și recomandările esențiale, în ordinea priorității.",
            "After payment confirmation or a Pro credit unlock, see the evidence, affected pages and essential fixes in priority order.",
          )}
        </p>
        <div className="steps">
          {[
            [
              FolderOpen,
              t("Cu un cont AVYRON", "With an AVYRON account"),
              t(
                "Autentifică-te înainte de cumpărare. Raportul se salvează în „Rapoartele mele”. Primești și un email cu linkul de acces.",
                "Sign in before purchase. Your report is saved under My reports. An email also links you to the report.",
              ),
            ],
            [
              Mail,
              t("Fără cont", "Without an account"),
              t(
                "Alege raportul de 25 lei și indică adresa de email. După confirmarea plății îl deschizi aici sau prin linkul privat din email.",
                "Choose the RON 25 report and enter your email. Once payment is confirmed, open it here or use the private link in your email.",
              ),
            ],
            [
              Download,
              t("PDF și CSV", "PDF and CSV"),
              t(
                "Descarcă raportul complet în PDF sau lista de lucrări în CSV. Pentru a-l păstra, salvează fișierul local.",
                "Download the complete PDF or a CSV worklist. Save your copy locally to keep it.",
              ),
            ],
          ].map(([Icon, title, body], i) => {
            const Glyph = Icon as typeof Download;
            return (
              <div key={i}>
                <Glyph />
                <div>
                  <h3>{String(title)}</h3>
                  <p>{String(body)}</p>
                </div>
              </div>
            );
          })}
        </div>
        <p className="pilot">
          {test
            ? email
              ? t(
                  "Stripe în modul de test. Email limitat la destinatarul autorizat.",
                  "Stripe in test mode. Email restricted to the approved recipient.",
                )
              : t(
                  "Stripe în modul de test. Email dezactivat.",
                  "Stripe in test mode. Email disabled.",
                )
            : t(
                "Versiune de test. Plata și emailul sunt simulate local.",
                "Test version. Payment and email are simulated locally.",
              )}
        </p>
      </div>
      <div className="folio" aria-hidden="true">
        <div className="sheet">
          <div className="sheetTitle">
            <Mark id="sheet" size={40} /> Webmetry <span>01 / 03</span>
          </div>
          <small>{t("Exemplu de raport", "Sample report")}</small>
          <strong>{t("Priorități de remediere", "Fix priorities")}</strong>
          <svg viewBox="0 0 360 128">
            <defs>
              <linearGradient id="waveFill" x2="0" y2="1">
                <stop stopColor="#0aa995" stopOpacity=".4" />
                <stop offset="1" stopColor="#09ad91" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[20, 50, 80, 110].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "h360"}
                stroke="#c8d9db"
                strokeDasharray="3 5"
              />
            ))}
            <path
              d="M0 104 Q38 98 72 69 T141 71 S200 99 235 62 S290 85 360 14 V128H0Z"
              fill="url(#waveFill)"
            />
            <path
              d="M0 104 Q38 98 72 69 T141 71 S200 99 235 62 S290 85 360 14"
              stroke="#068c80"
              strokeWidth="3"
              fill="none"
            />
          </svg>
          {[
            t("Legături interne", "Internal links"),
            t("Imagini și încărcare", "Images and loading"),
            t("Accesibilitate", "Accessibility"),
          ].map((s, i) => (
            <div className="sheetRow" key={s}>
              <b>0{i + 1}</b>
              {s}
              <ArrowUpRight size={16} />
            </div>
          ))}
        </div>
        <span className="formatBadge">
          <Download size={18} /> A4 / PDF
        </span>
      </div>
    </section>
  );
}

function Horizon() {
  return (
    <svg
      className="horizon"
      viewBox="0 0 1500 650"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ocean" cx=".49" cy=".49" r=".51">
          <stop stopColor="#040c14" />
          <stop offset=".78" stopColor="#071320" />
          <stop offset=".95" stopColor="#0e4554" />
          <stop offset=".993" stopColor="#2da698" />
          <stop offset="1" stopColor="#bcfff0" />
        </radialGradient>
        <linearGradient id="rim">
          <stop stopColor="#12749a" />
          <stop offset=".48" stopColor="#6dffe1" />
          <stop offset=".67" stopColor="#fff5c9" />
          <stop offset=".8" stopColor="#ffc279" />
          <stop offset="1" stopColor="#007584" />
        </linearGradient>
        <radialGradient id="dawn">
          <stop stopColor="#fff4d7" />
          <stop offset=".15" stopColor="#ffba72" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff923b" stopOpacity="0" />
        </radialGradient>
        <clipPath id="world">
          <circle cx="850" cy="1640" r="1410" />
        </clipPath>
      </defs>
      {Array.from({ length: 90 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 347) % 1500}
          cy={20 + ((i * 71) % 347)}
          r={i % 8 ? 0.85 : 1.55}
          fill={i % 5 ? "#bafff7" : "#ffdeb4"}
          opacity={0.13 + (i % 6) / 13}
        />
      ))}
      <g transform="rotate(-8 850 230)">
        <circle cx="850" cy="1640" r="1410" fill="url(#ocean)" />
        <g clipPath="url(#world)" fill="none" stroke="#8affef" strokeWidth=".7">
          {Array.from({ length: 31 }, (_, i) => (
            <circle
              key={i}
              cx="850"
              cy="1640"
              r={1409 - i * i * 0.58}
              opacity={0.35 - i * 0.01}
            />
          ))}
          {Array.from({ length: 55 }, (_, i) => (
            <path
              key={i}
              d={
                "M" +
                (i * 25 + 150) +
                " 150 Q" +
                (i * 37 - 160) +
                " 330 " +
                (i * 89 - 1650) +
                " 660"
              }
              opacity=".17"
            />
          ))}
        </g>
        {[0, 5, 16, 33, 66].map((dy, i) => (
          <circle
            key={dy}
            cx="850"
            cy="1640"
            r={1410 + dy}
            fill="none"
            stroke="url(#rim)"
            opacity={i ? 0.42 / i : 1}
            strokeWidth={i ? 0.8 : 2}
          />
        ))}
        <ellipse
          cx="1105"
          cy="252"
          rx="211"
          ry="104"
          fill="url(#dawn)"
          opacity=".55"
        />
        <ellipse cx="1105" cy="252" rx="140" ry="5" fill="url(#dawn)" />
        <circle cx="1105" cy="252" r="4" fill="#ffffdd" />
      </g>
    </svg>
  );
}
export function Footer({
  lang,
  t,
  example,
}: {
  lang: Lang;
  t: Text;
  example?: () => void;
}) {
  const base = example ? "" : wm.paths[lang];
  return (
    <footer className="cinema">
      <Horizon />
      <div className="wrap">
        <div className="signal">
          <div>
            <small>Webmetry / AVYRON</small>
            <h2>
              {t(
                "Privește site-ul prin ochii vizitatorilor.",
                "See your site through your visitors’ eyes.",
              )}
            </h2>
            <div className="row">
              <a className="primary action" href={base + "#audit-scan"}>
                <ScanLine />
                {t("Începe analiza", "Start an audit")}
                <ArrowRight />
              </a>
              {example && (
                <button className="action" onClick={example}>
                  {t("Explorează exemplul", "Explore a sample")}
                </button>
              )}
            </div>
          </div>
          <div className="sculpture">
            <Mark id="monument" size={270} />
          </div>
        </div>
        <div className="endGrid">
          <div>
            <a href={wm.paths[lang]}>
              <Logo />
            </a>
            <p>
              {t(
                "Analiză web pentru magazine, servicii și agenții.",
                "Website analysis for stores, services and agencies.",
              )}
            </p>
          </div>
          <div>
            <small>{t("Produs", "Product")}</small>
            <a href={base + "#delivery"}>
              <Download />
              {t("Livrarea raportului", "Report delivery")}
            </a>
            <a href={base + "#pricing"}>
              <CreditCard />
              {t("Tarife", "Pricing")}
            </a>
            <a href={base + "#agency"}>
              <ChartNoAxesCombined />
              {t("Pentru agenții", "For agencies")}
            </a>
          </div>
          <div>
            <small>{t("Resurse", "Resources")}</small>
            <a href={base + "#guides"}>
              <BookOpen />
              {t("Metodologie și ghiduri", "Methods and guides")}
            </a>
            <a href={base + "#questions"}>
              <KeyRound />
              {t("Întrebări frecvente", "Frequently asked questions")}
            </a>
            <a href={wm.account} target="_blank" rel="noreferrer">
              <Globe2 />
              AVYRON <ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="endLine">
          <span>© AVYRON</span>
          <a href={wm.account + t("/gdpr", "/en/privacy")}>
            {t("Confidențialitate", "Privacy")}
          </a>
          <a href={wm.account + t("/termeni", "/en/terms")}>
            {t("Termeni", "Terms")}
          </a>
          <a href="#root" aria-label={t("Sus", "Back to top")}>
            <ArrowUp />
          </a>
        </div>
      </div>
    </footer>
  );
}

export function Questions({ t }: { t: Text }) {
  const questions = [
    [
      t("Ce pot verifica gratuit?", "What can I check for free?"),
      t(
        "Începi cu o adresă publică. Rezumatul arată paginile verificate, prioritățile principale, dovezile disponibile și un prim pas de remediere.",
        "Start with a public URL. The summary shows pages checked, key priorities, available evidence and a first fix.",
      ),
    ],
    [
      t("Ce primesc pentru 25 lei?", "What does RON 25 include?"),
      t(
        "Cumperi o singură versiune a raportului. Include constatările din aria verificată, pașii de remediere și exporturile PDF și CSV. Este o plată unică.",
        "You buy one report version with findings from the checked pages, repair steps and PDF and CSV downloads. This is a one-time payment.",
      ),
    ],
    [
      t(
        "Pot primi raportul fără cont?",
        "Can I get a report without an account?",
      ),
      t(
        "Da, pentru raportul individual. Folosești emailul de la comandă pentru a primi un link privat. În test, mesajul este disponibil doar în previzualizarea locală.",
        "Yes, for a single report. A private link goes to the checkout email. In test mode the message appears only in the local preview.",
      ),
    ],
    [
      t("Cum compar două versiuni?", "How do I compare two versions?"),
      t(
        "În Pro, deschide un raport deblocat și alege o versiune anterioară din același proiect și aceeași origine. O verificare lipsă rămâne neconfirmată.",
        "With Pro, open an unlocked report and choose an earlier version from the same project and origin. Missing evidence remains unconfirmed.",
      ),
    ],
    [
      t(
        "Un audit garantează indexarea sau conformitatea?",
        "Does an audit guarantee indexing or compliance?",
      ),
      t(
        "Rezultatul descrie eșantionul la momentul analizei. Indexarea se confirmă în instrumentele motoarelor de căutare, iar conformitatea necesită și verificări manuale.",
        "Findings describe the sample at the time of the audit. Verify indexing in search tools and supplement automated accessibility checks with manual review.",
      ),
    ],
  ];
  return (
    <section className="questions" id="questions">
      <h2>{t("Întrebări frecvente", "Frequently asked questions")}</h2>
      {questions.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
