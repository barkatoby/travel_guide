"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onSessionChange, type SessionUser } from "@/services/data/auth";
import { isSupabaseConfigured } from "@/services/supabase/client";

/** undefined: noch unbekannt, null: nicht angemeldet. */
const SessionContext = createContext<SessionUser | null | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    return onSessionChange((next) =>
      // Ein erneuertes Token ändert den Benutzer nicht.
      setUser((old) => (old && next && old.id === next.id ? old : next)),
    );
  }, []);

  return <SessionContext value={user}>{children}</SessionContext>;
}

export const useSession = () => useContext(SessionContext);

/** Nur innerhalb von AuthGate verwenden. */
export function useUser(): SessionUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error("useUser ohne Anmeldung");
  return user;
}
