"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

export default function QrScanner({ onCode, onClose }: { onCode: (code: string) => Promise<string>; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handler = useRef(onCode);
  handler.current = onCode;
  const [message, setMessage] = useState("Présentez la carte devant la caméra.");

  useEffect(() => {
    let stream: MediaStream | undefined, timer = 0, stopped = false, last = "";
    const canvas = document.createElement("canvas");
    async function tick() {
      const v = video.current;
      if (stopped || !v) return;
      if (v.videoWidth) {
        canvas.width = v.videoWidth; canvas.height = v.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(v, 0, 0);
        const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        const [center, code] = found?.data.split("|").map((s) => s.trim()) || [];
        if (center === "AL HASHIM" && code && code !== last) {
          last = code;
          try { setMessage(await handler.current(code)); } catch { last = ""; setMessage("Erreur réseau, réessayez."); }
        }
      }
      timer = window.setTimeout(tick, 250);
    }
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) { video.current.srcObject = s; void video.current.play(); }
        void tick();
      })
      .catch(() => setMessage("Caméra indisponible : autorisez-la dans le navigateur."));
    return () => { stopped = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
      <div className="bg-white text-slate-900 rounded-2xl w-full max-w-md p-4 space-y-3">
        <video ref={video} playsInline muted className="w-full rounded-xl bg-black" />
        <p className="text-sm font-bold text-center">{message}</p>
        <button type="button" onClick={onClose} className="w-full py-2 rounded-xl border border-slate-300 text-sm font-bold cursor-pointer">Fermer</button>
      </div>
    </div>
  );
}
