import { Suspense } from "react";
import { ListingEditor } from "@/components/account/ListingEditor";

export const metadata = { title: "Publier une annonce" };

export default function CompteAnnoncesEditerPage() {
  return (
    <Suspense fallback={null}>
      <ListingEditor />
    </Suspense>
  );
}
