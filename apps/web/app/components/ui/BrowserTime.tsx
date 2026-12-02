"use client";

import { useSyncExternalStore } from "react";
import { formatWhen } from "@/lib/format";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function BrowserTime({ iso }: { iso: string }) {
  const isBrowser = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  return <time dateTime={iso}>{formatWhen(iso, isBrowser ? undefined : "UTC")}</time>;
}
