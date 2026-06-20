import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

const SearchBar = ({ layersData, onSelectFeature }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef(null);

  // Flatten point features for search indexing
  const getSearchableFeatures = () => {
    const searchableLayers = ['tourist_places', 'heritage_sites', 'hotels', 'restaurants'];
    const features = [];
    
    searchableLayers.forEach(key => {
      if (layersData[key] && layersData[key].features) {
        layersData[key].features.forEach(f => {
          features.push(f);
        });
      }
    });
    
    return features;
  };

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const searchable = getSearchableFeatures();

    // Perform case-insensitive match on name, category, description, and keywords
    const filtered = searchable.filter(f => {
      const name = f.properties.name?.toLowerCase() || '';
      const cat = f.properties.category?.toLowerCase() || '';
      const desc = f.properties.description?.toLowerCase() || '';
      
      // Handle special generic searches like "temple", "lake", "cave", "hotels", "restaurants"
      const matchesText = name.includes(lowerQuery) || cat.includes(lowerQuery) || desc.includes(lowerQuery);
      
      // Custom aliases mapping (e.g. "Davis Falls" matching "Devi's Falls")
      const matchesAliases = 
        (lowerQuery.includes('davis') && name.includes("devi's")) ||
        (lowerQuery.includes('peace') && name.includes("peace")) ||
        (lowerQuery.includes('stupa') && name.includes("peace")) ||
        (lowerQuery.includes('temple') && desc.includes("temple")) ||
        (lowerQuery.includes('cave') && desc.includes("cave"));

      return matchesText || matchesAliases;
    });

    setResults(filtered.slice(0, 10)); // Limit to 10 entries
  }, [query, layersData]);

  // Handle click outside search component to hide suggestions dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (feature) => {
    onSelectFeature(feature);
    setQuery(feature.properties.name);
    setShowDropdown(false);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setShowDropdown(false);
  };

  return (
    <section className="sidebar-section search-section" ref={containerRef}>
      <div className="search-container">
        <Search className="search-icon" size={16} />
        <input
          type="text"
          id="search-input"
          placeholder="Search tourist places, hotels, temples..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          autoComplete="off"
        />
        {query && (
          <button onClick={handleClear} className="search-clear-btn" title="Clear Search">
            <X size={16} />
          </button>
        )}
      </div>

      {showDropdown && results.length > 0 && (
        <div id="search-results" className="search-results-dropdown">
          {results.map((feature) => (
            <div
              key={feature.properties.id}
              className="search-result-item"
              onClick={() => handleSelectResult(feature)}
            >
              <div className="result-name">{feature.properties.name}</div>
              <div className="result-cat">{feature.properties.category}</div>
            </div>
          ))}
        </div>
      )}

      {showDropdown && query.trim() !== '' && results.length === 0 && (
        <div id="search-results" className="search-results-dropdown">
          <div className="search-result-item" style={{ color: 'var(--text-muted)' }}>
            No matches found.
          </div>
        </div>
      )}
    </section>
  );
};

export default SearchBar;
