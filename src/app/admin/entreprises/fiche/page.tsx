import { Suspense } from "react";
import { AdminOrganization } from "@/components/admin/AdminOrganizations";

export const metadata = { title: "Autiva Admin" };

export default function Page() {
  return (
    <Suspense>
      <AdminOrganization />
    </Suspense>
  );
}
