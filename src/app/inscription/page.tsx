import { SignupView } from "@/components/auth/SignupView";

export const metadata = {
  title: "Créer un compte",
  robots: { index: false },
};

export default function InscriptionPage() {
  return (
    <SignupView />
  );
}
