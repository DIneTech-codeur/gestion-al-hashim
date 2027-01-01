"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";

type Notify = (m: string, t?: "success" | "error") => void;
const ITEMS = [["directeur", "Signature et cachet du Directeur"], ["centre", "Cachet du Centre"]] as const;

// Réduit l'image avant l'envoi.
async function toPng(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 600 / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export default function CachetsCentre({ notify }: { notify: Notify }) {
  const [images, setImages] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const res = await apiFetch("/api/seals");
    if (res.ok) setImages(await res.json());
  }, []);
  useEffect(() => { void load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function send(key: string, file?: File) {
    if (!file) return;
    const res = await apiFetch("/api/seals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, data: await toPng(file) }) });
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Image enregistrée.", "success");
    await load();
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-sm">
      <h3 className="font-bold">Cachets des bulletins</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        {ITEMS.map(([key, label]) => (
          <label key={key} className="block border border-slate-200 rounded-xl p-3 text-center cursor-pointer">
            <span className="font-semibold">{label}</span>
            {images[key] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={images[key]} alt={label} className="mx-auto my-2 max-h-32" />
            ) : <span className="block my-6 text-slate-500">Aucune image</span>}
            <input type="file" accept="image/png,image/jpeg" className="w-full text-xs" onChange={(e) => void send(key, e.target.files?.[0])} />
          </label>
        ))}
      </div>
    </div>
  );
}
