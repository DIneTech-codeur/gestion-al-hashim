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

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const fields = new FormData(e.currentTarget);
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: fields.get("username"), password: fields.get("password") }),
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
      <button type="submit" className="login-submit" disabled={loading}>{loading ? "Connexion…" : "Se connecter"}<ArrowRight size={19}/></button>
    </form>
  </Portal>;
}
