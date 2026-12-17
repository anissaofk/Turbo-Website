import { Suspense } from "react";
import { OrgPublicView } from "@/components/pro/OrgPublicView";

export const metadata = { title: "Entreprise" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OrgPublicView />
    </Suspense>
  );
}
