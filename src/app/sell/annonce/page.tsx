import { Suspense } from "react";
import { SellEditor } from "@/components/sell/SellEditor";

export const metadata = {
  title: "Vendre un véhicule",
  robots: { index: false },
};

export default function SellEditorPage() {
  return (
    <Suspense fallback={null}>
      <SellEditor />
    </Suspense>
  );
}
