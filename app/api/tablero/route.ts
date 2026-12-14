import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { fail } from "@/lib/http";
import { authorize } from "@/lib/access";
import { loadTablero, recentDays } from "@/lib/tablero";

const CAN_VIEW = ["Dirección", "Gerencia", "Administrador"];
const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));

export async function GET(req: Request) {
  const s = await authorize(CAN_VIEW, "tablero");
  if (s instanceof Response) return s;
  const db = sql();
  const days = await recentDays(db);
  const q = new URL(req.url).searchParams.get("day");
  const day = isDay(q) ? q : days[days.length - 1] ?? new Date().toISOString().slice(0, 10);
  return NextResponse.json(await loadTablero(db, day, days.includes(day) || !days.length ? days : [...days, day].sort().slice(-5)));
}
