import { Suspense } from "react";
import { LoginView } from "@/components/auth/LoginView";

export const metadata = {
  title: "Connexion",
  robots: { index: false },
};

export default function ConnexionPage() {
  return (
    <Suspense fallback={null}>
      <LoginView />
    </Suspense>
  );
}
