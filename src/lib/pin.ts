import { createHmac, randomInt } from "crypto";

// Empreinte stable du PIN : changer SESSION_SECRET oblige à regénérer tous les PIN.
export function hashPin(pin: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Clé de session privée manquante ou trop courte.");
  return createHmac("sha256", secret).update(`pin:${pin}`).digest("hex");
}

export function newPin() {
  let pin = "";
  do pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
  while (/^(\d)\1{5}$/.test(pin) || pin === "123456" || pin === "654321");
  return pin;
}
