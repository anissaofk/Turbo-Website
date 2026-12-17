import { ProShell } from "@/components/pro/ProShell";

export const metadata = {
  title: "Autiva Business",
  robots: { index: false },
};

export default function ProLayout({ children }: { children: React.ReactNode }) {
  return <ProShell>{children}</ProShell>;
}
