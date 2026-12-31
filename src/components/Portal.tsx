import { ArrowUpRight, BookOpenText, Calculator, ChevronRight, ClipboardList, Copy, Download, MapPin, ShieldCheck, Check } from "lucide-react";
import { useState, type ReactNode } from "react";
import { type UserRole } from "@/lib/permissions";
import { AlHashimLogo } from "./ui/SharedUi";

export const profiles = [
  { id: "ADMIN", label: "Administrateur", description: "Tous les modules et les paramètres", icon: ShieldCheck, tone: "green" },
  { id: "SECRETARIAT", label: "Secrétariat", description: "Inscriptions, dossiers et documents", icon: ClipboardList, tone: "blue" },
  { id: "COMPTABLE", label: "Comptable", description: "Paiements, reçus et dépenses", icon: Calculator, tone: "gold" },
  { id: "ENSEIGNANT", label: "Enseignant", description: "Classes, présences et évaluations", icon: BookOpenText, tone: "violet" },
] as const;

export function Portal({ children, tools }: { children: ReactNode; tools?: ReactNode }) {
  return <main className="access">
    <div className="access-wrap">
      <div className="access-card">
        <section className="access-art" aria-label="AL-HASHIM MANAGEMENT">
          <div className="brand-lockup">
            <AlHashimLogo size={59} />
            <div><b>AL-HASHIM</b><span>Management</span></div>
          </div>
          <div className="art-heading">
            <div className="ornament" aria-hidden="true"><i/></div>
            <p>Atelier d’Apprentissage<br/>du Quran et des Métiers</p>
            <span><MapPin size={17} strokeWidth={1.9} /> Djougou, Bénin</span>
          </div>
        </section>
        <div className="access-pane"><div className="access-inner">{children}</div></div>
      </div>
      {tools && <div className="access-tools">{tools}</div>}
    </div>
  </main>;
}

export function ProfileLabel({ role, detail = false, name }: { role: UserRole; detail?: boolean; name?: string }) {
  const profile = profiles.find(p => p.id === role)!;
  const Icon = profile.icon;
  return <>
    <span className={`profile-icon ${profile.tone}`}><Icon strokeWidth={1.85}/></span>
    <span className="profile-text"><strong>{name || profile.label}</strong>{detail && <small>{name ? profile.label : profile.description}</small>}</span>
    {detail ? <ChevronRight className="profile-next" size={18}/> : <ArrowUpRight className="profile-next" size={15}/>}
  </>;
}

// Only an explicitly published address may be copied, never an iframe or preview URL.
export function DemoTools({ published, file }: { published?: string; file?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  async function copy() {
    if (!published) return;
    try {
      await navigator.clipboard.writeText(published);
      setState("copied");
      setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("manual");
    }
  }
  return <>
    {published && <button type="button" onClick={copy} aria-live="polite">
      {state === "copied" ? <Check size={16}/> : <Copy size={16}/>}
      {state === "copied" ? "Lien de test copié" : "Copier le lien de test"}
    </button>}
    {published && file && <i aria-hidden="true"/>}
    {file && <a href={file} download="AL-HASHIM-essai.html"><Download size={16}/>Version hors ligne</a>}
    {state === "manual" && <div className="copy-field"><label>Appuyez longuement pour copier :
      <input readOnly value={published} onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()}/>
    </label></div>}
  </>;
}
