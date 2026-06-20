import React from 'react';

const Legend = ({ visibility }) => {
  // Checks if any overlay elements are currently visible
  const hasVisibleLayer = Object.values(visibility).some(v => v);
  if (!hasVisibleLayer) return null;

  return (
    <div id="map-legend" className="legend-panel">
      <h4>Map Legend</h4>
      <div className="legend-items">
        {/* Dynamic Category Markers */}
        {visibility.tourist_places && (
          <div className="legend-item">
            <span>📍</span> 
            <span>Tourist Attraction</span>
          </div>
        )}
        
        {visibility.heritage_sites && (
          <div className="legend-item">
            <span>⛩</span> 
            <span>Heritage & Religious</span>
          </div>
        )}

        {visibility.trekking_routes && (
          <div className="legend-item">
            <span>🥾</span> 
            <span>Trekking Trail</span>
          </div>
        )}

        {visibility.hotels && (
          <div className="legend-item">
            <span>🏨</span> 
            <span>Hotel</span>
          </div>
        )}

        {visibility.restaurants && (
          <div className="legend-item">
            <span>🍽</span> 
            <span>Restaurant</span>
          </div>
        )}



        {/* Dynamic Administrative Boundaries */}
        {(visibility.pokhara_boundary || visibility.kaski_boundary || visibility.gandaki_boundary) && (
          <>
            <div className="legend-divider"></div>
            {visibility.pokhara_boundary && (
              <div className="legend-item">
                <span className="legend-line border-local"></span>
                <span>🔴 Pokhara MC</span>
              </div>
            )}
            {visibility.kaski_boundary && (
              <div className="legend-item">
                <span className="legend-line border-district"></span>
                <span>🔵 Kaski District</span>
              </div>
            )}
            {visibility.gandaki_boundary && (
              <div className="legend-item">
                <span className="legend-line border-province"></span>
                <span>🟣 Gandaki Province</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Legend;
