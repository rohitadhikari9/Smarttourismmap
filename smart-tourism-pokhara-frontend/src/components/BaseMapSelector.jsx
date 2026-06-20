import React from 'react';
import { Map, Globe, Mountain } from 'lucide-react';

const BaseMapSelector = ({ baseMap, setBaseMap }) => {
  return (
    <div className="basemap-selector-panel">
      <h4>Base Map Layers</h4>
      <div className="basemap-options">
        <button
          className={`basemap-btn ${baseMap === 'osm' ? 'active' : ''}`}
          onClick={() => setBaseMap('osm')}
          title="OpenStreetMap"
        >
          <Map size={18} />
          <span>OSM</span>
        </button>

        <button
          className={`basemap-btn ${baseMap === 'satellite' ? 'active' : ''}`}
          onClick={() => setBaseMap('satellite')}
          title="Google / Esri Satellite Imagery"
        >
          <Globe size={18} />
          <span>Satellite</span>
        </button>

        <button
          className={`basemap-btn ${baseMap === 'topo' ? 'active' : ''}`}
          onClick={() => setBaseMap('topo')}
          title="Open Topographic Map"
        >
          <Mountain size={18} />
          <span>Topographic</span>
        </button>
      </div>
    </div>
  );
};

export default BaseMapSelector;
