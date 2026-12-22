export interface GeoCoords {
  lat: number;
  lng: number;
}

export type GeoErrorCode = "unsupported" | "denied" | "unavailable" | "timeout";

export class GeoLocationError extends Error {
  code: GeoErrorCode;
  constructor(code: GeoErrorCode, message: string) {
    super(message);
    this.name = "GeoLocationError";
    this.code = code;
  }
}

/**
 * Request the user's current GPS position from the browser.
 */
export function getCurrentGpsPosition(timeoutMs = 10000): Promise<GeoCoords> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      reject(new GeoLocationError("unsupported", "Pelayar ni tak sokong GPS."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new GeoLocationError("denied", "Izin lokasi ditolak."));
        } else if (err.code === err.TIMEOUT) {
          reject(new GeoLocationError("timeout", "Masa GPS tamat — cuba lagi."));
        } else {
          reject(new GeoLocationError("unavailable", "Tak dapat kesan lokasi GPS."));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60_000,
      }
    );
  });
}

/**
 * Reverse-geocode GPS coordinates into a short place name + address using OpenStreetMap Nominatim.
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ name: string; address: string } | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const addr = data.address ?? {};
    const shortName =
      data.name ||
      addr.amenity ||
      addr.shop ||
      addr.restaurant ||
      addr.cafe ||
      addr.road ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.city ||
      addr.town ||
      "Lokasi GPS";
    const parts = [
      addr.road,
      addr.suburb || addr.neighbourhood || addr.quarter,
      addr.city || addr.town || addr.village,
      addr.state,
    ].filter(Boolean);
    const shortAddress =
      parts.length > 0
        ? Array.from(new Set(parts)).join(", ")
        : (data.display_name ?? "").split(",").slice(0, 3).join(",").trim();

    return {
      name: shortName,
      address: shortAddress || "Malaysia",
    };
  } catch {
    return null;
  }
}

/**
 * Haversine distance in kilometers between two coordinates.
 */
export function distanceKm(a: GeoCoords, b: GeoCoords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sLat = Math.sin(dLat / 2);
  const sLng = Math.sin(dLng / 2);
  const h =
    sLat * sLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sLng *
      sLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
  return `${km.toFixed(1)} km`;
}
