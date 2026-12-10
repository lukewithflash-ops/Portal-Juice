"use client";

import { useSyncExternalStore } from "react";
import { isNativeApp } from "@/lib/native";

const subscribe = () => () => {};

/** True inside the iOS app (html.pj-native). False on the server and on the web, so the web renders exactly as before. */
export function useIsNative(): boolean {
  return useSyncExternalStore(subscribe, isNativeApp, () => false);
}
