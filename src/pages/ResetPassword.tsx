import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cfAuth } from "@/lib/cfAuth";
import { useLang } from "@/i18n/LanguageContext";
import { resetSchema } from "@/lib/validators/auth";
import { z } from "zod";
import PageBackLink from "@/components/site/PageBackLink";
import { PasswordInput } from "@/components/auth/PasswordInput";

type Input = z.infer<typeof resetSchema>;

const ResetPassword = () => {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  useEffect(() => {
    import("@/lib/seo").then(({ setPageMeta }) =>
      setPageMeta({
        title: "Setează o parolă nouă — Avyron",
        description: "Definește o parolă nouă pentru contul tău Avyron.",
        path: "/reset-password",
      })
    );
  }, []);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<Input>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = async (data: Input) => {
    if (!token) return toast.error("Link invalid — token lipsă");
    setSubmitting(true);
    try {
      await cfAuth.reset(token, data.password);
      toast.success(t.auth.passwordUpdated);
      navigate("/auth", { replace: true });
    } catch (error: unknown) {
      toast.error(error instanceof Error && error.message === "weak_password"
        ? lang === "ro" ? "Alege o parolă neuzuală de minimum 15 caractere." : "Choose a unique passphrase of at least 15 characters."
        : error instanceof Error ? error.message : t.auth.updatePassword);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen grid place-items-center p-6 bg-background">
      <div className="w-full max-w-md space-y-6">
        <PageBackLink to="/auth" label={t.auth.backToLogin} />
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold">{t.auth.updatePassword}</h1>
          {!token && <p className="text-xs text-destructive">Token lipsă din URL.</p>}
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rp-pass">{t.auth.newPassword}</Label>
            <PasswordInput id="rp-pass" autoComplete="new-password" {...form.register("password")} />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">{lang === "ro" ? "Alege o frază unică de 15–1024 caractere." : "Choose a unique passphrase of 15–1024 characters."}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rp-conf">{t.auth.confirmPassword}</Label>
            <PasswordInput id="rp-conf" autoComplete="new-password" {...form.register("confirm")} />
            {form.formState.errors.confirm && (
              <p className="text-xs text-destructive">{form.formState.errors.confirm.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full rounded-full h-11" disabled={submitting || !token}>
            {submitting ? "..." : t.auth.updatePassword}
          </Button>
        </form>
      </div>
    </main>
  );
};

export default ResetPassword;
