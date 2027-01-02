import { qaGuide } from "@/shared/articleNextStep";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SERVICE_DECISION_GUIDES } from "@/data/serviceDecisionGuides";
import type { ServiceEnquiryKey } from "@/shared/serviceEnquiries";

export default function ServiceDecisionGuide({ service, lang }: { service: ServiceEnquiryKey; lang: "ro" | "en" }) {
  const brief = { "premium-website": "website", "online-store": "ecommerce", "marketing-ads": "ads", apps: "application", "seo-ai": null }[service];
  const { title, steps, related, project, resource } = SERVICE_DECISION_GUIDES[service][lang];

  return (
    <section className="mt-14 border-y border-current/15 py-8 md:py-12" aria-labelledby="service-decision-title">
      <h2 id="service-decision-title" className="max-w-3xl font-display text-2xl font-extrabold leading-tight md:text-3xl">{title}</h2>
      <dl className="mt-5 grid gap-5 md:grid-cols-2 md:gap-8">
        {steps.map(([label, detail]) => (
          <div key={label}>
            <dt className="font-semibold">{label}</dt>
            <dd className="mt-1 text-sm leading-relaxed opacity-80 md:text-base">{detail}</dd>
          </div>
        ))}
      </dl>
      <Link to={related.path} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
        {related.label}<ArrowRight size={16} aria-hidden />
      </Link>
      {project && (
        <p className="mt-2">
          <Link to={project.path} hrefLang={project.hrefLang} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
            {project.label}<ArrowRight size={16} aria-hidden />
          </Link>
        </p>
      )}
      {resource && (
        <p className="mt-2">
          <Link to={resource.path} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
            {resource.label}<ArrowRight size={16} aria-hidden />
          </Link>
        </p>
      )}
      {service === "apps" && (
        <p className="mt-2">
          <Link to={qaGuide[lang]} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
            {lang === "ro" ? "Ce verificăm înainte de lansare pe mobil și desktop" : "What we test on mobile and desktop before launch"}<ArrowRight size={16} aria-hidden />
          </Link>
        </p>
      )}
      {brief && (
        <p className="mt-2">
          <a href={(lang === "ro" ? "" : "/en") + "/surveys?service=" + brief + "#brief-details"} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
            {lang === "ro" ? "Completează brieful de proiect" : "Prepare your project brief"}<ArrowRight size={16} aria-hidden />
          </a>
        </p>
      )}
    </section>
  );
}
