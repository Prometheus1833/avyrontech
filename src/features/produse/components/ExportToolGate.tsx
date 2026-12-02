import type {ReactNode} from "react";
import {Link} from "react-router-dom";
import {useAuth} from "@/hooks/useAuth";



export default function ExportToolGate({lang,children}:{lang:"ro"|"en";children:ReactNode}) {
  const {user,loading}=useAuth();
  if (user) return <>{children}</>;
  return <div className="grid min-h-40 place-items-center p-4 text-center">
    {loading ? <span role="status">{lang==="ro"?"Se verifică sesiunea…":"Checking session…"}</span> :
      <Link to="/auth?tab=register" state={{from:location.pathname}} className="rounded-xl border px-4 py-3">{lang==="ro"?"Intră în cont pentru a folosi generatorul gratuit":"Sign in to use the free generator"}</Link>}
  </div>;
}
