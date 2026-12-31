"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { Portal } from "./Portal";
import { apiFetch } from "@/lib/transport";

export default function LoginScreen({ onLoginSuccess, connectionError }: {
  onLoginSuccess: () => void;
  connectionError?: string;
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);

  const [admin, setAdmin] = useState(false);
  const [pin, setPin] = useState("");

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const fields = new FormData(e.currentTarget);
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch(admin ? "/api/auth/login" : "/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(admin ? { username: fields.get("username"), password: fields.get("password") } : { pin }),
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error || "Connexion refusée. Vérifiez vos identifiants.");
        return;
      }
      onLoginSuccess();
    } catch {
      setError("Le serveur du centre est injoignable. Vérifiez votre connexion Internet.");
    } finally {
      setLoading(false);
    }
  }

  return <Portal>
    <h1>Bienvenue</h1>
    <p className="subtext">Connectez-vous à votre espace de gestion.</p>
    {(error || connectionError) && <p className="access-error" role="alert">{error || connectionError}</p>}
    <form onSubmit={login} method="post">
      {!admin && <>
        <label htmlFor="login-pin" className="field-label">Votre PIN à 6 chiffres</label>
        <div className="login-field">
          <LockKeyhole size={19}/>
          <input id="login-pin" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        </div>
      </>}
      {admin && <>
      <label htmlFor="login-id" className="field-label">Identifiant ou e-mail</label>
      <div className="login-field">
        <UserRound size={19} />
        <input id="login-id" autoComplete="username" name="username" required placeholder="Votre identifiant ou e-mail" autoCapitalize="none" spellCheck={false} />
      </div>
      <label htmlFor="login-pass" className="field-label">Mot de passe</label>
      <div className="login-field">
        <LockKeyhole size={19}/>
        <input type={visible ? "text" : "password"} id="login-pass" name="password" required placeholder="••••••••" autoComplete="current-password"/>
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
          {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
        </button>
      </div>
      </>}
      <button type="submit" className="login-submit" disabled={loading}>{loading ? "Connexion…" : "Se connecter"}<ArrowRight size={19}/></button>
    </form>
    <a href="/parent" className="block mt-3 text-center text-sm underline">Vous êtes parent ? Cliquez ici</a>
    <button type="button" onClick={() => { setAdmin(!admin); setError(""); setPin(""); }} className="w-full mt-3 text-sm underline cursor-pointer">{admin ? "Connexion avec un PIN" : "Connexion administrateur"}</button>
  </Portal>;
}
