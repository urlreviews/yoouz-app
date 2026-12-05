import { useEffect, useState } from "react";

type GeoModule = typeof import("country-state-city");

let geoMod: GeoModule | null = null;
let geoLoadPromise: Promise<GeoModule> | null = null;
let countriesCache: any[] | null = null;
const statesCache = new Map<string, any[]>();
const stateCitiesCache = new Map<string, any[]>();
const countryCitiesCache = new Map<string, any[]>();
const listeners = new Set<() => void>();

/**
 * Lazily loads the 8.4MB `country-state-city` dataset ONLY when a user opens
 * a location/country/city selector — never during homepage load or profile/business prefetch.
 */
export function loadGeoLocationModule(): Promise<GeoModule> {
  if (geoMod) return Promise.resolve(geoMod);
  if (!geoLoadPromise) {
    geoLoadPromise = import("country-state-city").then((mod) => {
      geoMod = mod;
      countriesCache = mod.Country.getAllCountries();
      listeners.forEach((fn) => {
        try {
          fn();
        } catch {}
      });
      return mod;
    });
  }
  return geoLoadPromise;
}

export function isGeoLocationLoaded(): boolean {
  return geoMod !== null;
}

/**
 * React hook that triggers lazy loading of the geo dataset only when `enabled` is true
 * and re-renders the consumer immediately once loaded.
 */
export function useGeoLocationReady(enabled = true): boolean {
  const [ready, setReady] = useState<boolean>(() => geoMod !== null);

  useEffect(() => {
    if (!enabled) return;
    if (geoMod !== null) {
      if (!ready) setReady(true);
      return;
    }
    const onReady = () => setReady(true);
    listeners.add(onReady);
    loadGeoLocationModule().catch(() => {});
    return () => {
      listeners.delete(onReady);
    };
  }, [enabled, ready]);

  return ready;
}

export const cachedCountry = {
  getAllCountries: () => {
    if (countriesCache) return countriesCache;
    if (geoMod) {
      countriesCache = geoMod.Country.getAllCountries();
      return countriesCache;
    }
    return [];
  },
};

export const cachedState = {
  getStatesOfCountry: (isoCode: string) => {
    if (!isoCode || !geoMod) return [];
    if (statesCache.has(isoCode)) return statesCache.get(isoCode)!;
    const states = geoMod.State.getStatesOfCountry(isoCode) || [];
    statesCache.set(isoCode, states);
    return states;
  },
};

export const cachedCity = {
  getCitiesOfState: (countryCode: string, stateCode: string) => {
    if (!countryCode || !stateCode || !geoMod) return [];
    const key = `${countryCode}_${stateCode}`;
    if (stateCitiesCache.has(key)) return stateCitiesCache.get(key)!;
    const cities = geoMod.City.getCitiesOfState(countryCode, stateCode) || [];
    stateCitiesCache.set(key, cities);
    return cities;
  },
  getCitiesOfCountry: (isoCode: string) => {
    if (!isoCode || !geoMod) return [];
    if (countryCitiesCache.has(isoCode)) return countryCitiesCache.get(isoCode)!;
    const cities = geoMod.City.getCitiesOfCountry(isoCode) || [];
    const limited = cities.slice(0, 500);
    countryCitiesCache.set(isoCode, limited);
    return limited;
  },
};
