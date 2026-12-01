export interface TimeTint {
  color: string;
  opacity: number;
}

/**
 * Colour wash over the scene by the device's local hour (purely cosmetic, so
 * the device clock is fine here): warm dawn, clear day, orange dusk, blue night.
 */
export function timeTint(hour: number): TimeTint {
  if (hour >= 5 && hour < 9) return { color: '#ffd29a', opacity: 0.14 };
  if (hour >= 9 && hour < 17) return { color: '#fff7e0', opacity: 0.06 };
  if (hour >= 17 && hour < 20) return { color: '#ff8a4c', opacity: 0.16 };
  return { color: '#1e2a78', opacity: 0.26 };
}
