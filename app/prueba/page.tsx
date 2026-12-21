import { redirect } from "next/navigation";
import AltaPrueba from "@/components/AltaPrueba";
import { getSession } from "@/lib/auth";
import { trialDays } from "@/lib/trials";

export const metadata = { title: "SEN · Prueba gratis" };
export const dynamic = "force-dynamic";

export default async function PruebaPage() {
  if (await getSession()) redirect("/app");
  const days = await trialDays().catch(() => 14);
  return <AltaPrueba days={days} />;
}
