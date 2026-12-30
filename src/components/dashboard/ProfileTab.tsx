import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BadgeCheck, Camera } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { cfAuth, type CfProfile } from "@/lib/cfAuth";
import { useAuth } from "@/hooks/useAuth";
import { useLang } from "@/i18n/LanguageContext";
import { billingApi, type BillingAccount } from "@/lib/billingApi";

export function ProfileTab() {
  const { t, lang } = useLang();
  const { user, profile, isStaff, isAgencyPartner,hasCollaborations, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [billingProfile, setBillingProfile] = useState<BillingAccount["profile"]>(null);
  const [invoiceForm, setInvoiceForm] = useState({ invoiceEmail: "", registrationNumber: "", city: "", county: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    display_name: "",
    pseudonym: "",
    staff_role: "dev" as "dev" | "designer" | "marketing" | "support" | "admin",
    phone: "",
    address: "",
    entity_type: "individual" as NonNullable<CfProfile["entity_type"]>,
    company_name: "",
    cui: "",
    social_facebook: "",
    social_instagram: "",
    social_tiktok: "",
    website: "",
    language: "ro" as "ro" | "en",
    theme: "system" as "light" | "dark" | "system",
  });

  useEffect(() => {
    if (profile) {
      setForm({
        display_name: profile.display_name ?? "",
        pseudonym: profile.pseudonym ?? "",
        staff_role: profile.staff_role ?? "dev",
        phone: profile.phone ?? "",
        address: profile.address ?? "",
        entity_type: profile.entity_type ?? "individual",
        company_name: profile.company_name ?? "",
        cui: profile.cui ?? "",
        social_facebook: profile.social_facebook ?? "",
        social_instagram: profile.social_instagram ?? "",
        social_tiktok: profile.social_tiktok ?? "",
        website: profile.website ?? "",
        language: profile.language,
        theme: profile.theme,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (!user || isStaff) return;
    let active = true;
    void billingApi.account().then((account) => {
      if (!active) return;
      setBillingProfile(account.profile);
      setInvoiceForm({ invoiceEmail: account.profile?.invoice_email || "", registrationNumber: account.profile?.registration_number || "", city: account.profile?.city || "", county: account.profile?.county || "" });
    }).catch(() => {});
    return () => { active = false; };
  }, [user, isStaff]);

  const handleAvatar = async (file: File) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("Fișierul depășește 5MB");
    setUploading(true);
    try {
      await cfAuth.uploadAvatar(file);
      await refreshProfile();
      toast.success(t.auth.profile.saved);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Încărcarea avatarului a eșuat");
    } finally {
      setUploading(false);
    }
  };

  const onSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // staff_role is never sent from the client — only admins can change it server-side.
      const { staff_role: _ignoredRole, phone, ...details } = form;
      const safeForm = phone === (profile?.phone ?? "") ? details : { ...details, phone };
      await cfAuth.updateProfile(safeForm satisfies Partial<CfProfile>);
      if (!isStaff) await billingApi.saveProfile({
        entityType: form.entity_type === "individual" ? "individual" : "company",
        legalName: (form.entity_type === "individual" ? form.display_name : form.company_name).trim() || null,
        taxId: isCompany ? form.cui.trim() || null : null,
        registrationNumber: invoiceForm.registrationNumber.trim() || null,
        address: form.address.trim() || null,
        city: invoiceForm.city.trim() || null,
        county: invoiceForm.county.trim() || null,
        countryCode: billingProfile?.country_code || "RO",
        invoiceEmail: invoiceForm.invoiceEmail.trim() || user.email,
        automaticCharging: Boolean(billingProfile?.automatic_charging),
        defaultProvider: billingProfile?.default_provider || null,
      });

      await refreshProfile();
      toast.success(t.auth.profile.saved);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Salvarea profilului a eșuat");
    } finally {
      setSaving(false);
    }
  };

  const initials = (form.display_name || user?.email || "A")
    .split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  const isCompany = form.entity_type !== "individual";
  const entityLabel = t.auth.entity[form.entity_type];

  return (
    <div className="mx-auto max-w-5xl space-y-3">
      {hasCollaborations&&<Link to="/profil?tab=my-collaborations" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 text-sm text-violet-200">{isAgencyPartner && <BadgeCheck aria-hidden className="size-4 text-cyan-300" />}{isAgencyPartner ? "Avy Partner" : lang === "en" ? "My collaborations" : "Colaborările mele"}<span aria-hidden="true">→</span></Link>}
      <div>
        <h2 className="text-xl font-display font-bold leading-tight">{t.auth.profile.title}</h2>
        <p className="text-xs text-muted-foreground">{t.auth.profile.subtitle}</p>
        {!isStaff && <p className="mt-2 inline-flex rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">{t.auth.entityType}: {entityLabel}</p>}
      </div>

      <Card>
        <CardHeader className="py-3"><CardTitle className="text-sm">{t.auth.profile.avatar}</CardTitle></CardHeader>
        <CardContent className="flex items-center gap-3 pt-0 pb-3">
          <Avatar className="size-14">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-gradient-to-br from-foreground to-brand text-background text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleAvatar(e.target.files[0])} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Camera className="size-3.5 mr-1.5" />{uploading ? "..." : t.auth.profile.changeAvatar}
            </Button>
            <p className="text-[10px] text-muted-foreground mt-1">JPG, PNG • max 5MB</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3"><CardTitle className="text-sm">Date personale</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2.5 pt-0 pb-3">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">{t.auth.displayName}</Label>
            <Input className="h-8 text-sm" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">{t.auth.email}</Label>
            <Input className="h-8 text-sm" value={user?.email ?? ""} disabled />
          </div>
          <div className="space-y-1">
            <Label className="text-xs" htmlFor="profile-phone">{t.auth.profile.phone}</Label>
            <Input id="profile-phone" type="tel" autoComplete="tel" maxLength={40} aria-describedby="profile-phone-note" className="h-8 text-sm" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <p id="profile-phone-note" className="text-xs text-muted-foreground">
              {lang === "ro" ? "Dacă numărul este asociat doar acestui cont, îl poți folosi împreună cu parola la conectare." : "If this number is unique to your account, you can use it with your password to sign in."}
            </p>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">{t.auth.profile.address}</Label>
            <Textarea rows={2} className="text-sm min-h-[56px]" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          {isStaff ? (
            <>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">{t.auth.profile.pseudonym}</Label>
                <Input
                  className="h-8 text-sm"
                  value={form.pseudonym}
                  onChange={(e) => setForm({ ...form, pseudonym: e.target.value })}
                  placeholder="ex: Alex_Dev"
                />
                <p className="text-[10px] text-muted-foreground">{t.auth.profile.pseudonymHint}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t.auth.profile.staffRole}</Label>
                {/* Read-only: roles are assigned server-side by an admin, never self-set. */}
                <Input
                  className="h-8 text-sm"
                  value={t.auth.profile.staffRoles[form.staff_role] ?? form.staff_role}
                  readOnly
                  disabled
                  aria-readonly="true"
                />
              </div>

            </>
          ) : (
            <>
              <div className="space-y-1">
                <Label className="text-xs">{t.auth.entityType}</Label>
                <Select value={form.entity_type} onValueChange={(v) => setForm({ ...form, entity_type: v as typeof form.entity_type })}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">{t.auth.entity.individual}</SelectItem>
                    <SelectItem value="srl">{t.auth.entity.srl}</SelectItem>
                    <SelectItem value="pfa">{t.auth.entity.pfa}</SelectItem>
                    <SelectItem value="ii">{t.auth.entity.ii}</SelectItem>
                    <SelectItem value="startup">{t.auth.entity.startup}</SelectItem>
                    <SelectItem value="public_institution">{t.auth.entity.public_institution}</SelectItem>
                    <SelectItem value="avyron_partner">{t.auth.entity.avyron_partner}</SelectItem>
                    <SelectItem value="other">{t.auth.entity.other}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {isCompany && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">{form.entity_type === "startup" ? (lang === "ro" ? "Nume start-up" : "Start-up name") : form.entity_type === "public_institution" ? (lang === "ro" ? "Numele instituției" : "Institution name") : form.entity_type === "avyron_partner" ? (lang === "ro" ? "Nume partener / brand" : "Partner / brand name") : t.auth.profile.companyName}</Label>
                    <Input className="h-8 text-sm" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t.auth.profile.cui}</Label>
                    <Input className="h-8 text-sm" value={form.cui} onChange={(e) => setForm({ ...form, cui: e.target.value })} />
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {isStaff && <Card>
        <CardHeader className="py-3"><CardTitle className="text-sm">{t.auth.profile.socials}</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2.5 pt-0 pb-3">
          <div className="space-y-1"><Label className="text-xs">Facebook</Label>
            <Input className="h-8 text-sm" placeholder="https://facebook.com/..." value={form.social_facebook} onChange={(e) => setForm({ ...form, social_facebook: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Instagram</Label>
            <Input className="h-8 text-sm" placeholder="https://instagram.com/..." value={form.social_instagram} onChange={(e) => setForm({ ...form, social_instagram: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">TikTok</Label>
            <Input className="h-8 text-sm" placeholder="https://tiktok.com/@..." value={form.social_tiktok} onChange={(e) => setForm({ ...form, social_tiktok: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">{t.auth.profile.website}</Label>
            <Input className="h-8 text-sm" placeholder="https://..." value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
        </CardContent>
      </Card>}

      {!isStaff && <Card>
        <CardHeader className="py-3"><CardTitle className="text-sm">Date pentru facturare</CardTitle><p className="text-xs text-muted-foreground">Completează doar ce este necesar pentru persoana fizică sau organizația ta. Aceste date se folosesc la emiterea facturii după plata confirmată.</p></CardHeader>
        <CardContent className="grid gap-2.5 pb-3 pt-0 sm:grid-cols-2">
          <div className="space-y-1"><Label className="text-xs">E-mail pentru facturi</Label><Input type="email" className="h-8 text-sm" value={invoiceForm.invoiceEmail} onChange={(event) => setInvoiceForm((current) => ({ ...current, invoiceEmail: event.target.value }))} placeholder={user?.email || ""} /></div>
          {isCompany && <div className="space-y-1"><Label className="text-xs">Nr. înregistrare (opțional)</Label><Input className="h-8 text-sm" value={invoiceForm.registrationNumber} onChange={(event) => setInvoiceForm((current) => ({ ...current, registrationNumber: event.target.value }))} /></div>}
          <div className="space-y-1"><Label className="text-xs">Localitate</Label><Input className="h-8 text-sm" value={invoiceForm.city} onChange={(event) => setInvoiceForm((current) => ({ ...current, city: event.target.value }))} /></div>
          <div className="space-y-1"><Label className="text-xs">Județ</Label><Input className="h-8 text-sm" value={invoiceForm.county} onChange={(event) => setInvoiceForm((current) => ({ ...current, county: event.target.value }))} /></div>
        </CardContent>
      </Card>}

      <Card>
        <CardHeader className="py-3"><CardTitle className="text-sm">Preferințe</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2.5 pt-0 pb-3">
          <div className="space-y-1">
            <Label className="text-xs">{t.auth.profile.language}</Label>
            <Select value={form.language} onValueChange={(v) => setForm({ ...form, language: v as "ro" | "en" })}>
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ro">Română</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">{t.auth.profile.theme}</Label>
            <Select
              value={form.theme}
              onValueChange={(v) => {
                const next = v as typeof form.theme;
                setForm({ ...form, theme: next });
                localStorage.setItem("theme", next);
                const root = document.documentElement;
                root.classList.remove("light", "dark");
                if (next === "system") {
                  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
                  root.classList.add(prefersDark ? "dark" : "light");
                } else {
                  root.classList.add(next);
                }
              }}
            >
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="light">{t.auth.profile.themes.light}</SelectItem>
                <SelectItem value="dark">{t.auth.profile.themes.dark}</SelectItem>
                <SelectItem value="system">{t.auth.profile.themes.system}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row gap-2 justify-end">
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link to="/forgot-password">{t.auth.profile.changePassword}</Link>
        </Button>
        <Button size="sm" onClick={onSave} disabled={saving} className="rounded-full">
          {saving ? "..." : t.auth.profile.save}
        </Button>
      </div>
    </div>
  );
}
