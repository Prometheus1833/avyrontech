import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cfAuth } from "@/lib/cfAuth";
import { useLang } from "@/i18n/LanguageContext";
import { forgotSchema } from "@/lib/validators/auth";
import { z } from "zod";
import PageBackLink from "@/components/site/PageBackLink";

type Input = z.infer<typeof forgotSchema>;

const ForgotPassword = () => {
  const { t, lang } = useLang();
  const location = useLocation();
  const previous = forgotSchema.safeParse({ email: location.state?.email });
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    import("@/lib/seo").then(({ setPageMeta }) =>
      setPageMeta({
        title: "Resetare parolă — Avyron",
        description:
          "Ai uitat parola? Primește un link sigur pe email pentru a-ți reseta accesul la contul Avyron.",
        path: "/forgot-password",
      })
    );
  }, []);

  const form = useForm<Input>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: previous.success ? previous.data.email : "" },
  });

  const onSubmit = async (data: Input) => {
    setSubmitting(true);
    try {
      await cfAuth.forgot(data.email);
      setSent(true);
      toast.success(t.auth.resetSent);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Solicitarea nu a putut fi trimisă");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen grid place-items-center p-6 bg-background">
      <div className="w-full max-w-md space-y-6">
        <PageBackLink to="/auth" label={t.auth.backToLogin} />

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold">{t.auth.forgot}</h1>
          <p className="text-sm text-muted-foreground">{lang === "ro"
            ? "Introdu adresa contului ca să primești un link de resetare."
            : "Enter your account email to request a reset link."}</p>
        </div>

        {sent ? (
          <div className="rounded-2xl border border-border bg-secondary/40 p-5 text-sm">
            ✓ {t.auth.resetSent}
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fp-email">{t.auth.email}</Label>
              <Input id="fp-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} {...form.register("email")} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full rounded-full h-11" disabled={submitting}>
              {submitting ? "..." : t.auth.sendReset}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
};

export default ForgotPassword;
