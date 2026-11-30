import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function RegistrationBenefit({ ro }: { ro: boolean }) {
  const { user, loading } = useAuth();
  if (loading || user) return null;
  return (
    <p className="max-w-lg text-sm text-slate-300">
      {ro
        ? "Exportul unui logo 2D standard este gratuit cu un cont AVYRON."
        : "Export a standard 2D logo for free with an AVYRON account."}{" "}
      <Link
        className="text-cyan-100 underline underline-offset-4"
        to="/auth?tab=register"
      >
        {ro ? "Creează un cont" : "Create an account"}
      </Link>
    </p>
  );
}
