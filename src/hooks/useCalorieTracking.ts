"use client";

import { useEffect, useState } from "react";
import {
  isCalorieTrackingEnabled,
  subscribeCalorieTracking,
} from "@/lib/calories";

export function useCalorieTracking(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(isCalorieTrackingEnabled());
    return subscribeCalorieTracking(setEnabled);
  }, []);

  return enabled;
}
