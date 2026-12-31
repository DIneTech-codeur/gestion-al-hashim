import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Pwa from "./pwa";

export const metadata: Metadata = {
  title: "AL-HASHIM Management · Djougou, Bénin",
  description: "Espace de gestion de l’Atelier d’Apprentissage du Quran et des Métiers AL-HASHIM, à Djougou.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className="antialiased">{children}<Pwa /></body></html>;
}
