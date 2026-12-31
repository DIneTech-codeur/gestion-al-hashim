"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";
import { formatFCFA } from "@/lib/types";

interface Row { id: number; receiptNumber: string; name: string; amount: number; reason: string; cancelledBy: string; cancelledAt: string }

export default function CancelledReceipts({ refresh }: { refresh: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    void apiFetch("/api/finances/cancelled").then(async (r) => { if (r.ok) setRows((await r.json()).rows); });
  }, [refresh]);
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
      <h3 className="font-bold text-sm mb-2">Reçus annulés ({rows.length})</h3>
      {rows.length > 0 && (
        <table className="w-full text-xs text-left">
          <thead><tr>{["Numéro", "Élève", "Montant", "Motif", "Date", "Annulé par"].map((h) => <th key={h} className="py-1 pr-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="py-1.5 pr-3 font-mono">{r.receiptNumber}</td><td className="pr-3">{r.name}</td><td className="pr-3">{formatFCFA(r.amount)}</td>
                <td className="pr-3">{r.reason}</td><td className="pr-3">{new Date(r.cancelledAt).toLocaleDateString("fr-FR")}</td><td>{r.cancelledBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
