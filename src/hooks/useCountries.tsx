import { useSQLiteContext } from 'expo-sqlite';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { listCountries } from '../db/repository';
import type { Country } from '../db/types';

interface CountriesContextValue {
  countries: Country[];
  /** A Map lookup, so a list does not scan the table once per row. */
  countryFor: (code: string | null | undefined) => Country | null;
}

const CountriesContext = createContext<CountriesContextValue | null>(null);

/** The country table, read once: only migrations write it. */
export function CountriesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    let cancelled = false;
    listCountries(db).then((rows) => {
      if (!cancelled) setCountries(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const value = useMemo(() => {
    const byCode = new Map(countries.map((c) => [c.country_code, c]));
    return {
      countries,
      countryFor: (code: string | null | undefined) => (code ? (byCode.get(code) ?? null) : null),
    };
  }, [countries]);

  return <CountriesContext.Provider value={value}>{children}</CountriesContext.Provider>;
}

export function useCountries() {
  const ctx = useContext(CountriesContext);
  if (!ctx) throw new Error('useCountries must be used inside CountriesProvider');
  return ctx;
}
