"use client";

import { useCallback, useEffect, useState } from "react";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/domain";
import Aviso from "./Aviso";

type U = { id: number; email: string; role: string; status: "invitado" | "activo"; superadmin?: boolean };

export default function Users({ meId, superadmin = false }: { meId: number; superadmin?: boolean }) {
  const [users, setUsers] = useState<U[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Operador");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [porQuitar, setPorQuitar] = useState<number | null>(null); // confirmación en la misma fila, sin ventana del navegador

  const load = useCallback(async () => {
    const r = await fetch("/api/users");
    if (r.ok) setUsers((await r.json()).users);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function invite() {
    setMsg(null);
    const r = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setEmail(""); setMsg({ t: "Invitación registrada. La persona activa su cuenta en «Activar invitación»." }); load(); }
    else setMsg({ t: j.error ?? "No se pudo invitar.", bad: true });
  }
  async function remove(u: U) {
    setPorQuitar(null);
    const r = await fetch(`/api/users?id=${u.id}`, { method: "DELETE" });
    if (!r.ok) setMsg({ t: (await r.json().catch(() => ({}))).error ?? "No se pudo quitar.", bad: true });
    else setMsg({ t: `Quitaste a ${u.email}.` });
    load();
  }

  return (
    <>
      <div>
        <div className="text-12 mb-6 fw-600 c-primary">Administración</div>
        <h1 className="m-0 text-44 lh-1_05 c-primary">Usuarios e invitaciones</h1>
      </div>
      <form className="blueprint p-18 flex flex-wrap gap-12 items-end" onSubmit={(e) => { e.preventDefault(); invite(); }}
>
        <div className="flex-2-1-240 flex flex-col gap-4">
          <label htmlFor="inv-em" className="label-strong">Correo a invitar<span className="req" aria-hidden="true">*</span></label>
          <input id="inv-em" className="input" type="email" required placeholder="nombre@lacteoslaquinta.com.mx" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="flex-1-1-200 flex flex-col gap-4">
          <label htmlFor="inv-rol" className="label-strong">Rol</label>
          <select id="inv-rol" className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </div>
        <button className="btn btn-primary" type="submit">Enviar invitación</button>
      </form>
      <Aviso msg={msg} />
      <div className="blueprint p-16 overflow-x-auto">
        <table className="table min-w-520">
          <thead><tr><th>Correo</th><th>Rol</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.email}</td><td>{u.superadmin ? "Superadmin (soporte TGE)" : u.role}</td>
                <td><span className={u.status === "activo" ? "chip chip-success" : "chip chip-warning"}>{u.status === "activo" ? "Activo" : "Invitado"}</span></td>
                <td className="text-right">{u.id !== meId && (superadmin || !u.superadmin) && (porQuitar === u.id ? (
                  <span className="inline-flex gap-8 items-center">
                    <span className="text-14">¿Quitar a {u.email}?</span>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(u)}>Sí, quitar</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setPorQuitar(null)}>Cancelar</button>
                  </span>
                ) : <button className="btn btn-secondary btn-sm" onClick={() => setPorQuitar(u.id)}>Quitar</button>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
