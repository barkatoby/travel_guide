import type { Metadata } from "next";
import { NewPassword } from "@/features/settings/new-password";

export const metadata: Metadata = { title: "Neues Passwort" };

export default function Page() {
  return <NewPassword />;
}
