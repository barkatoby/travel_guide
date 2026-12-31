/** Verbundene Apps: Zustimmung geben und wieder nehmen (Supabase OAuth). */
import { isAllowedRedirect } from "@/domain/oauth";
import { supabase } from "../supabase/client";
import { DataError, toDataError } from "./errors";

const FOREIGN =
  "Diese Anfrage kommt nicht von Claude und wird nicht angenommen.";

export type Consent =
  | { kind: "ask"; clientName: string }
  /** Schon früher zugestimmt: direkt zurück. */
  | { kind: "redirect"; url: string };

const checked = (url: string) => {
  if (!isAllowedRedirect(url)) throw new DataError(FOREIGN);
  return url;
};

export async function getConsent(authorizationId: string): Promise<Consent> {
  const { data, error } =
    await supabase().auth.oauth.getAuthorizationDetails(authorizationId);
  if (error) throw toDataError(error);
  if ("redirect_url" in data) {
    return { kind: "redirect", url: checked(data.redirect_url) };
  }
  checked(data.redirect_uri);
  return { kind: "ask", clientName: data.client.name };
}

/** Liefert die Adresse, zu der der Browser zurückkehren soll. */
export async function decideConsent(
  authorizationId: string,
  approve: boolean,
): Promise<string> {
  const { oauth } = supabase().auth;
  const { data, error } = await (approve
    ? oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
    : oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true }));
  if (error) throw toDataError(error);
  return checked(data.redirect_url);
}

export async function listConnections() {
  const { data, error } = await supabase().auth.oauth.listGrants();
  if (error) throw toDataError(error);
  return data.map((grant) => ({
    clientId: grant.client.id,
    name: grant.client.name,
    since: grant.granted_at,
  }));
}

export async function removeConnection(clientId: string) {
  const { error } = await supabase().auth.oauth.revokeGrant({ clientId });
  if (error) throw toDataError(error);
}
