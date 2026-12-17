import { Suspense } from "react";
import { ProEditor } from "@/components/pro/ProPages";

export const metadata = { title: "Véhicule · Autiva Business" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProEditor />
    </Suspense>
  );
}
