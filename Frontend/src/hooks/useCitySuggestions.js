import { useEffect, useState } from 'react';
import { searchCities } from '../services/api';

export const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

/**
 * Debounced city suggestions for the text the user has typed.
 * Nothing is requested below MIN_QUERY_LENGTH characters, and answers for an
 * older query are ignored, so a slow response can never overwrite a newer one.
 */
export default function useCitySuggestions(term) {
  const [result, setResult] = useState({ key: '', items: [], error: '' });

  const query = term.trim();
  const key = query.toLowerCase();
  const active = query.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!active) return undefined;

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        const response = await searchCities(query);
        if (!cancelled) setResult({ key, items: response.data || [], error: '' });
      } catch (error) {
        if (!cancelled) setResult({ key, items: [], error: error.message });
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, query, key]);

  const settled = active && result.key === key;

  // While a new request is in flight, keep showing the previous list if it is
  // for a related query, so the dropdown doesn't flicker on every keystroke.
  const related = active && result.key && (key.startsWith(result.key) || result.key.startsWith(key));

  return {
    active,
    settled,
    loading: active && !settled,
    error: settled ? result.error : '',
    suggestions: settled || related ? result.items : []
  };
}
