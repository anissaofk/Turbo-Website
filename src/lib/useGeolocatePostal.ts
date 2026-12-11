"use client";

import { useCallback, useState } from "react";
import { formatPostalInput, nearestFsa, type GeoPoint } from "@/data/geo";

const CA_POSTAL = /^[A-Z]\d[A-Z](\d[A-Z]\d)?$/;

/** Géocodage inverse (OpenStreetMap Nominatim) → code postal canadien */
async function reversePostal(point: GeoPoint): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${point.lat}&lon=${point.lng}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: { postcode?: string } };
    const raw = data.address?.postcode?.replace(/\s+/g, "").toUpperCase();
    return raw && CA_POSTAL.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Localise l'utilisateur via le navigateur et renvoie son code postal
 * (ou le FSA de la ville connue la plus proche en repli).
 */
export function useGeolocatePostal(onPostal: (postal: string) => void) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState(false);

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError(true);
      return;
    }
    setLocating(true);
    setError(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const postal = (await reversePostal(point)) ?? nearestFsa(point);
        onPostal(formatPostalInput(postal));
        setLocating(false);
      },
      () => {
        setError(true);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, [onPostal]);

  return { locate, locating, error };
}
