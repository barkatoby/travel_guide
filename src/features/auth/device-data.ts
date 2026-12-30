import { cancelDownload } from "@/features/offline-maps/manager";
import { clearDismissals } from "@/features/offline-maps/prompt";
import { clearErrorLog } from "@/services/error-log";
import { offlineStore } from "@/services/maps/offline/store";
import { deleteLocalData } from "@/services/sync/session";

/** Räumt beim Ende einer Sitzung auf, was das Konto auf dem Gerät hinterließ. */
export async function clearDeviceData(userId: string) {
  await cancelDownload();
  await deleteLocalData(userId);
  clearDismissals();
  clearErrorLog();
  // Die Karten bleiben auf dem Gerät, ihre Namen nicht.
  await offlineStore().clearNames();
}
