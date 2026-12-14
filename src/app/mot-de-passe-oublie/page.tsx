import { ForgotView } from "@/components/auth/ForgotView";

export const metadata = {
  title: "Mot de passe oublié",
  robots: { index: false },
};

export default function MotDePasseOubliePage() {
  return (
    <ForgotView />
  );
}
