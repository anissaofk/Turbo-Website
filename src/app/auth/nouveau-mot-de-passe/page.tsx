import { Suspense } from "react";
import { ResetView } from "@/components/auth/ResetView";

export const metadata = {
  title: "Nouveau mot de passe",
  robots: { index: false },
};

export default function AuthNouveauMotDePassePage() {
  return (
    <Suspense fallback={null}>
      <ResetView />
    </Suspense>
  );
}
