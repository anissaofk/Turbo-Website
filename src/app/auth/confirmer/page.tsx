import { Suspense } from "react";
import { ConfirmView } from "@/components/auth/ConfirmView";

export const metadata = {
  title: "Confirmation",
  robots: { index: false },
};

export default function AuthConfirmerPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmView />
    </Suspense>
  );
}
