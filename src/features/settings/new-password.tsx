"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/states";
import { NewPasswordForm } from "./settings";

export function NewPassword() {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Neues Passwort" />
      <div className="max-w-sm">
        <NewPasswordForm onDone={() => router.push("/")} />
      </div>
    </>
  );
}
