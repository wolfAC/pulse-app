"use client";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { AREAS, type AreaId } from "../constants/areas";

/** Whether an area is switched on (Settings, Menu). One that is off shows nowhere: menu, Home and search leave it out. */
export function useAreaOn(): (id: AreaId) => boolean {
  const hidden = usePrefs((p) => p.hiddenAreas).data;
  return (id) => !hidden?.includes(AREAS.find((a) => a.id === id)?.href ?? "");
}
