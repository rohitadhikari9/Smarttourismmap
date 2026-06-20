import React from 'react';
import { Camera, Landmark, Route, Hotel, Utensils, Waves, Droplet, Milestone, Square } from 'lucide-react';

const LayerControl = ({ visibility, setVisibility }) => {
  const toggleLayer = (key) => {
    setVisibility(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const layersConfig = {
    tourism: [
      { key: 'tourist_places', label: 'Tourist Places', icon: <Camera size={14} />, className: 'checkbox-tourist' },
      { key: 'heritage_sites', label: 'Heritage & Religious', icon: <Landmark size={14} />, className: 'checkbox-heritage' },
      { key: 'trekking_routes', label: 'Trekking Trails', icon: <Route size={14} />, className: 'checkbox-trekking' },
      { key: 'hotels', label: 'Hotels', icon: <Hotel size={14} />, className: 'checkbox-hotels' },
      { key: 'restaurants', label: 'Restaurants', icon: <Utensils size={14} />, className: 'checkbox-restaurants' }
    ],
    physical: [
      { key: 'rivers', label: 'Rivers', icon: <Droplet size={14} />, className: 'checkbox-rivers' },
      { key: 'roads', label: 'Roads', icon: <Milestone size={14} />, className: 'checkbox-roads' }
    ],
    boundaries: [
      { key: 'pokhara_boundary', label: 'Pokhara Metropolitan', icon: <Square size={14} style={{ strokeDasharray: '3 3' }} />, className: 'checkbox-boundaries' },
      { key: 'kaski_boundary', label: 'Kaski District', icon: <Square size={14} />, className: 'checkbox-boundaries' },
      { key: 'gandaki_boundary', label: 'Gandaki Province', icon: <Square size={14} style={{ strokeDasharray: '5 5' }} />, className: 'checkbox-boundaries' }
    ]
  };

  const renderSection = (title, layers) => (
    <div className="card" style={{ marginBottom: '10px' }}>
      <h3>{title}</h3>
      <div className="checkbox-group">
        {layers.map(({ key, label, icon, className }) => (
          <label key={key} className={`custom-checkbox ${className}`}>
            <input
              type="checkbox"
              checked={visibility[key]}
              onChange={() => toggleLayer(key)}
            />
            <span className="checkmark"></span>
            <span className="label-icon">{icon}</span>
            {label}
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="layer-control-container">
      {renderSection('Tourism Layers', layersConfig.tourism)}
      {renderSection('Physical Features', layersConfig.physical)}
      {renderSection('Administrative Boundaries', layersConfig.boundaries)}
    </div>
  );
};

export default LayerControl;
