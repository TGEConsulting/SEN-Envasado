import { redirect } from "next/navigation";
import SuperadminBar from "@/components/SuperadminBar";
import { getSession } from "@/lib/auth";
import { isDemo } from "@/lib/demo";

export const metadata = { title: "SEN · Panel maestro" };
export const dynamic = "force-dynamic";

// Panel maestro: solo superadmin (personal de TGE). Cualquier otra sesión vuelve a la app; sin sesión, al login.
export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.superadmin || isDemo()) redirect("/app");
  return (
    <div className="shell">
      <div className="blueprint shell-frame">
        <div className="stripe shell-stripe" />
        <SuperadminBar email={s.email} />
        <main className="shell-main">{children}</main>
      </div>
    </div>
  );
}
