import { useEffect, useState } from 'react';
import {
  getFavorites,
  addFavorite,
  deleteFavorite
} from '../services/api';
import { Icon } from './Icons';

function FavoriteList({ weather, onCitySelect }) {
  const [favorites, setFavorites] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadFavorites = async () => {
    try {
      setError('');

      const response = await getFavorites();

      setFavorites(response.data || []);
    } catch (error) {
      setError(error.message);
    }
  };

  // Load the list once on mount. The setState calls happen after the await
  // (not synchronously in the effect), and `cancelled` stops a late response
  // from updating the component after it has unmounted.
  useEffect(() => {
    let cancelled = false;

    getFavorites()
      .then((response) => {
        if (!cancelled) setFavorites(response.data || []);
      })
      .catch((error) => {
        if (!cancelled) setError(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddFavorite = async () => {
    if (!weather) {
      setError('Search for a city first');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      await addFavorite({
        city: weather.city,
        country: weather.country,
        latitude: weather.latitude,
        longitude: weather.longitude
      });

      setMessage('City added to favorites');

      await loadFavorites();
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFavorite = async (id) => {
    try {
      setError('');

      await deleteFavorite(id);

      setMessage('Favorite removed');

      await loadFavorites();
    } catch (error) {
      setError(error.message);
    }
  };

  return (
    <section className="favorites-section">
      <div className="section-head">
        <div>
          <h2>Favorite Cities</h2>
          <p>Jump back to the places you check most.</p>
        </div>

        <button
          className="btn btn-primary"
          onClick={handleAddFavorite}
          disabled={!weather || loading}
        >
          {loading ? <span className="spinner" /> : <Icon name="heart" size={18} />}
          {loading ? 'Adding...' : 'Add Current City'}
        </button>
      </div>

      {message && (
        <p className="alert alert--ok" role="status">
          <Icon name="check" size={18} />{message}
        </p>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          <Icon name="alert" size={18} />{error}
        </p>
      )}

      {favorites.length === 0 ? (
        <p className="glass empty-note">No favorite cities yet.</p>
      ) : (
        <div className="favorite-list">
          {favorites.map((favorite) => (
            <div
              className="glass glass-hover favorite-item"
              key={favorite._id}
            >
              <button
                className="favorite-city"
                onClick={() => onCitySelect(favorite.city)}
              >
                <Icon name="pin" size={18} />
                <span>{favorite.city}, {favorite.country}</span>
              </button>

              <button
                className="icon-btn delete-button"
                onClick={() => handleDeleteFavorite(favorite._id)}
                aria-label={`Delete ${favorite.city} from favorites`}
                title="Delete"
              >
                <Icon name="trash" size={18} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default FavoriteList;
