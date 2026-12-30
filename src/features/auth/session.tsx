"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  forgetRevokedUser,
  onSessionChange,
  rememberedUser,
  type SessionUser,
} from "@/services/data/auth";
import { isSupabaseConfigured } from "@/services/supabase/client";
import { startSession } from "@/services/sync/session";
import { clearDeviceData } from "./device-data";

/** undefined: noch unbekannt, null: nicht angemeldet. */
const SessionContext = createContext<SessionUser | null | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const update = (next: SessionUser | null) => {
      if (next) startSession(next.id);
      // Ein erneuertes Token ändert den Benutzer nicht.
      setUser((old) => (old && next && old.id === next.id ? old : next));
    };
    // Ohne Verbindung nicht auf den Versuch warten, das Token zu erneuern.
    const offline = navigator.onLine ? null : rememberedUser();
    if (offline) queueMicrotask(() => update(offline));
    return onSessionChange(update, async (userId) => {
      await clearDeviceData(userId);
      forgetRevokedUser();
    });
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
