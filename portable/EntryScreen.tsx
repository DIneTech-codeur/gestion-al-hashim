import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MonitorSmartphone } from "lucide-react";
import { DemoTools, Portal, ProfileLabel } from "@/components/Portal";
import { chooseProfile, listProfiles } from "./profiles";
import { isPersistent } from "./store";

type Choice = Awaited<ReturnType<typeof listProfiles>>[number];
const isWeb = window.location.protocol === "https:";
const published = isWeb && window.location.hostname.endsWith(".deed.page") ? window.location.origin + "/" : undefined;
const file = isWeb ? window.location.origin + window.location.pathname : undefined;

export default function EntryScreen({ onLoginSuccess, connectionError }: {
  onLoginSuccess: () => Promise<void>;
  connectionError?: string;
}) {
  const [options, setOptions] = useState<Choice[] | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState("");
  const started = useRef(false);

  async function enter(choice: Choice) {
    if (opening) return;
    setOpening(true);
    setProblem("");
    try {
      await chooseProfile(choice.id);
      await onLoginSuccess();
      window.scrollTo(0, 0);
    } catch {
      setProblem("Ce profil n’est plus disponible. Rechargez pour actualiser la liste.");
    } finally {
      setOpening(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    listProfiles().then(async items => {
      setOptions(items);
      const requested = window.location.hash.slice(1).toUpperCase();
      const choice = items.find(item => item.original && item.role === requested);
      if (requested) {
        try { history.replaceState(null, "", location.href.split("#")[0]); } catch { /* local files */ }
      }
      if (choice) await enter(choice);
    }).catch(() => setProblem("La base d’essai n’a pas pu s’ouvrir. Utilisez une version récente de Chrome, Safari ou Firefox avec JavaScript activé."));
  }, []);

  return <Portal tools={file ? <DemoTools published={published} file={file}/> : undefined}>
    <span className="demo-eyebrow">Mode démonstration</span>
    <h1>Choisissez un profil</h1>
    <p className="subtext">Explorez les espaces de gestion sans mot de passe.</p>
    {(problem || connectionError) && <p role="alert" className="access-error">{problem || connectionError} <button onClick={() => location.reload()}>Réessayer</button></p>}
    {!options && !problem && <div role="status" className="flex gap-2 items-center text-sm py-6"><LoaderCircle className="animate-spin" size={18}/>Ouverture de la démo…</div>}
    <div className="profile-stack">
      {options?.map(option => <button key={option.id} type="button" disabled={opening} onClick={() => enter(option)} className="profile-action">
        <ProfileLabel detail role={option.role} name={option.original ? undefined : option.fullName}/>
      </button>)}
    </div>
    <div className="demo-hint"><MonitorSmartphone size={19}/><p>
      {isPersistent() ? "Vos essais sont enregistrés dans ce navigateur uniquement." : "Le stockage est bloqué. Vos essais seront perdus à la fermeture de cette page."} Utilisez des données fictives.
    </p></div>
  </Portal>;
}
