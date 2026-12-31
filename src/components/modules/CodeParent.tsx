"use client";
import { useState } from "react";
import { apiFetch } from "@/lib/transport";

export default function CodeParent({ learnerId, phone, notify }: { learnerId: number; phone: string; notify: (m: string, t?: "success" | "error") => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  let number = phone.replace(/\D/g, "").replace(/^00/, "");
  if (number.length === 8) number = `01${number}`;
  if (number.length === 10) number = `229${number}`;

  async function generate() {
    if (!window.confirm("Générer un PIN pour ce parent ? Son ancien PIN ne marchera plus.")) return;
    setBusy(true);
    const res = await apiFetch("/api/parent/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ learnerId }) });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) return notify(j.error || "Refusé.", "error");
    setPin(j.pin);
  }

  return (
    <div className="space-y-2">
      <button type="button" disabled={busy} onClick={() => void generate()} className="w-full py-2.5 rounded-xl border border-emerald-800 text-emerald-800 font-bold cursor-pointer">Code parent (PIN)</button>
      {pin && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center space-y-2">
          <p>Affiché une seule fois</p>
          <p className="text-3xl font-extrabold tracking-[0.3em]">{pin}</p>
          <a className="underline font-bold" target="_blank" rel="noreferrer" href={`https://wa.me/${number}?text=${encodeURIComponent(`AL-HASHIM : suivez votre enfant sur ${window.location.origin}/parent avec votre numéro et le PIN ${pin}. Ne le partagez pas.`)}`}>Envoyer au parent par WhatsApp</a>
        </div>
      )}
    </div>
  );
}
