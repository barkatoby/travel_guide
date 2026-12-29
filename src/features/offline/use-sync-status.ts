"use client";

import { useSyncExternalStore } from "react";
import {
  getStatus,
  initialStatus,
  subscribeStatus,
} from "@/services/sync/session";

export const useSyncStatus = () =>
  useSyncExternalStore(subscribeStatus, getStatus, initialStatus);

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

export const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
