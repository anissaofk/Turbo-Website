import { AccountShell } from "@/components/account/AccountShell";

export const metadata = {
  title: "Mon espace",
  robots: { index: false },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
