import { useId, useState } from 'react';
import { searchCities } from '../services/api';
import useCitySuggestions from '../hooks/useCitySuggestions';
import { Icon } from './Icons';

const secondaryText = (place) => [place.state, place.country].filter(Boolean).join(', ');

const noMatchMessage = (text) =>
  `We couldn't find a city matching "${text}". Check the spelling or try a nearby larger city.`;

/**
 * The search bar: a text box with a city dropdown and the Search button.
 * Weather is only requested through `onSelect`, i.e. after a city was chosen.
 */
function CityAutocomplete({ value, onValueChange, onSelect, onInvalid, busy }) {
  const listId = useId();

  // `term` is what the user typed. It is only set by typing, so filling the
  // box from code (picking a favourite, choosing a suggestion) never opens the list.
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [chosen, setChosen] = useState(null);
  const [resolving, setResolving] = useState(false);

  const { active, loading, error, suggestions } = useCitySuggestions(term);

  const showList = open && active;
  // The spelling differs from every real city name, so these are corrections to confirm.
  const didYouMean = suggestions.length > 0 && suggestions[0].matchType === 'similar';
  const activeIndex = highlight < suggestions.length ? highlight : -1;

  const choose = (place) => {
    setChosen(place);
    setTerm('');
    setOpen(false);
    setHighlight(-1);
    onValueChange(place.label);
    onSelect(place);
  };

  const handleChange = (event) => {
    onValueChange(event.target.value);
    setTerm(event.target.value);
    setChosen(null);
    setHighlight(-1);
    setOpen(true);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!suggestions.length) return;
      event.preventDefault();
      setOpen(true);

      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlight((activeIndex + step + suggestions.length) % suggestions.length);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Enter' && showList && activeIndex >= 0) {
      // Enter on a highlighted suggestion selects it (instead of submitting).
      event.preventDefault();
      choose(suggestions[activeIndex]);
    }
  };

  // Search button / Enter with nothing highlighted: use the city that was
  // already picked, otherwise the best match for what was typed.
  const handleSubmit = async (event) => {
    event.preventDefault();

    const text = value.trim();

    if (text.length < 2) {
      onInvalid('Please enter a city name');
      return;
    }

    if (chosen && chosen.label === text) {
      choose(chosen);
      return;
    }

    // Spelling corrections are never applied silently: show them and let the
    // user pick one. A plain match (or a city still being typed) is used as before.
    const review = (list) => {
      const best = list[0];

      if (!best) {
        onInvalid(noMatchMessage(text));
      } else if (best.matchType === 'similar') {
        onInvalid('');
        setTerm(text);
        setHighlight(-1);
        setOpen(true);
      } else {
        choose(best);
      }
    };

    // Only trust the list if it belongs to this text (the box may have been
    // filled from code, e.g. by picking a favourite).
    if (term.trim() === text && suggestions.length > 0 && !loading) {
      review(suggestions);
      return;
    }

    try {
      setResolving(true);
      const response = await searchCities(text);
      review(response.data || []);
    } catch (err) {
      onInvalid(err.message);
    } finally {
      setResolving(false);
    }
  };

  const disabled = busy || resolving;

  return (
    <form onSubmit={handleSubmit} className="glass search" role="search">
      <Icon name="pin" className="search-pin" />

      <div className="city-combo">
        <input
          type="text"
          placeholder="Enter city name"
          aria-label="City name"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />

        {showList && (
          <ul className="glass city-suggestions" id={listId} role="listbox" aria-label="City suggestions">
            {didYouMean && (
              <li className="city-hint" role="presentation">
                No exact match for "{term.trim()}". Did you mean:
              </li>
            )}

            {suggestions.map((place, index) => (
              <li
                key={place.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={`city-option${index === activeIndex ? ' is-active' : ''}`}
                // mousedown (not click) + preventDefault keeps focus in the input,
                // so the list isn't closed by blur before the choice registers.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(place);
                }}
                onMouseEnter={() => setHighlight(index)}
              >
                <Icon name="pin" size={16} />
                <span className="city-option-text">
                  <strong>{place.name}</strong>
                  <small>{secondaryText(place)}</small>
                </span>
              </li>
            ))}

            {suggestions.length === 0 && (
              <li className="city-status" role="presentation">
                {error
                  ? "Couldn't load suggestions. Try again."
                  : loading ? 'Searching cities…' : noMatchMessage(term.trim())}
              </li>
            )}
          </ul>
        )}
      </div>

      <button type="submit" className="btn btn-primary" disabled={disabled}>
        {disabled ? <span className="spinner" /> : <Icon name="search" size={18} />}
        {disabled ? 'Searching...' : 'Search'}
      </button>
    </form>
  );
}

export default CityAutocomplete;
