import React from 'react';

const InfoPanel = ({ layersData, visibility }) => {
  // Helper to retrieve feature count dynamically based on layer visibility
  const getCount = (key) => {
    if (!visibility[key] || !layersData[key]) return 0;
    return layersData[key].features ? layersData[key].features.length : 0;
  };

  const totalAttractions = getCount('tourist_places');
  const totalHotels = getCount('hotels');
  const totalRestaurants = getCount('restaurants');
  const totalHeritage = getCount('heritage_sites');
  const totalLakes = getCount('lakes');

  return (
    <div className="info-overlay-panel">
      <h4><i className="fa-solid fa-chart-simple"></i> Pokhara GIS Summary</h4>
      <div className="info-stat-row">
        <span>Tourist Places:</span>
        <span>{totalAttractions}</span>
      </div>
      <div className="info-stat-row">
        <span>Heritage Sites:</span>
        <span>{totalHeritage}</span>
      </div>
      <div className="info-stat-row">
        <span>Hotels:</span>
        <span>{totalHotels}</span>
      </div>
      <div className="info-stat-row">
        <span>Restaurants:</span>
        <span>{totalRestaurants}</span>
      </div>
      <div className="info-stat-row">
        <span>Lakes:</span>
        <span>{totalLakes}</span>
      </div>
    </div>
  );
};

export default InfoPanel;
