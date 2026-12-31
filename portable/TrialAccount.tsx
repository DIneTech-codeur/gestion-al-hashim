// The public, standalone trial deliberately has no password controls.
export function ChangePassword() { return null; }
export function InitialPassword() {
  return <p className="text-xs text-amber-800">Utilisez un nom et un e-mail fictifs (ex. essai@example.invalid). Ce profil de démonstration apparaîtra dans ce navigateur uniquement.</p>;
}
