"use client";

import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/transport";

export function InitialPassword({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return <input type="password" required minLength={8} maxLength={256} autoComplete="new-password" aria-label="Mot de passe initial" placeholder="Mot de passe initial (8 caractères minimum)" value={value} onChange={e => onChange(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"/>;
}

type PasswordProps = {
  id: number; username: string; onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
};

export function ChangePassword({id,username,notify,onRefresh}: PasswordProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (fields.get("pass") !== fields.get("confirm")) return setError("Les mots de passe ne correspondent pas.");
    setBusy(true);
    try {
      const result = await apiFetch("/api/admin", {
        method: "PATCH", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({entity:"user", id, newPassword: fields.get("pass")}),
      });
      if (!result.ok) throw new Error();
      setOpen(false);
      notify(`Mot de passe de ${username} modifié.`);
      await onRefresh();
    } catch { setError("Modification impossible. Réessayez plus tard."); }
    finally { setBusy(false); }
  }
  return <>
    <button className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold" type="button" onClick={() => { setError(""); setOpen(true); }}>Mot de passe</button>
    {open && <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Modifier le mot de passe">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm"><h3 className="font-bold text-base mb-4">Mot de passe de {username}</h3>
        <form className="space-y-4" onSubmit={change}>
          <label className="block">Nouveau mot de passe<input className="w-full p-3 rounded-xl border mt-1 border-slate-300" required minLength={8} maxLength={256} name="pass" type="password" autoComplete="new-password"/></label>
          <label className="block">Confirmation<input className="w-full p-3 rounded-xl border mt-1 border-slate-300" required name="confirm" type="password" autoComplete="new-password"/></label>
          {error && <p role="alert" className="text-rose-800">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="bg-slate-100 rounded-xl px-4 py-2" disabled={busy} onClick={() => setOpen(false)}>Annuler</button><button className="bg-emerald-800 rounded-xl text-white px-4 py-2 font-bold" type="submit" disabled={busy}>Confirmer</button></div>
        </form>
      </div>
    </div>}
  </>;
}
