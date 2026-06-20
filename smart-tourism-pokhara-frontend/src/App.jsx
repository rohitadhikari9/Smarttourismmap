import React, { useState, useEffect, useRef } from 'react';
import { Compass, Moon, Sun, Layers, Info } from 'lucide-react';
import MapContainerComponent from './components/MapContainer';
import Sidebar from './components/Sidebar';
import BaseMapSelector from './components/BaseMapSelector';
import Legend from './components/Legend';

function App() {
  const [layersData, setLayersData] = useState({
    tourist_places: null,
    heritage_sites: null,
    hotels: null,
    restaurants: null,
    lakes: null,
    rivers: null,
    roads: null,
    trekking_routes: null,
    pokhara_boundary: null,
    kaski_boundary: null,
    gandaki_boundary: null
  });

  const [visibility, setVisibility] = useState({
    tourist_places: true,
    heritage_sites: true,
    hotels: true,
    restaurants: true,
    lakes: true,
    rivers: true,
    roads: true,
    trekking_routes: true,
    pokhara_boundary: true,
    kaski_boundary: true,
    gandaki_boundary: true
  });

  const [selectedFeature, setSelectedFeature] = useState(null);
  const [activeTab, setActiveTab] = useState('explore');
  const [theme, setTheme] = useState('dark');
  const mapRef = useRef(null);

  // GIS Tools state hooks
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [measurementPoints, setMeasurementPoints] = useState([]);
  const [bufferFeature, setBufferFeature] = useState(null);
  const [bufferDistance, setBufferDistance] = useState(1000);
  const [bufferGeometry, setBufferGeometry] = useState(null);
  const [bufferResults, setBufferResults] = useState([]);
  const [shapefileGeoJson, setShapefileGeoJson] = useState(null);
  const [nearestPathResult, setNearestPathResult] = useState(null);
  const [baseMap, setBaseMap] = useState('osm');

  const cleanGeoJSON = (geojson, key) => {
    if (!geojson || !geojson.features) return geojson;

    const mercatorToWgs84 = (x, y) => {
      const lng = (x / 20037508.34) * 180;
      let lat = (y / 20037508.34) * 180;
      lat = (180 / Math.PI) * (2 * Math.atan(Math.exp((lat * Math.PI) / 180)) - Math.PI / 2);
      return [lng, lat];
    };

    const standardizeCaveName = (name) => {
      if (!name) return name;
      const lower = name.toLowerCase();
      if (lower.includes('gupteshwor')) return 'Gupteshwor Mahadev Cave';
      if (lower.includes('mahendra')) return 'Mahendra Cave';
      if (lower.includes('bat')) return 'Bat Cave';
      return name;
    };

    const VERIFIED_COORDINATES = {
      "Phewa Lake": [83.9596, 28.2096],
      "Begnas Lake": [84.0973, 28.1739],
      "Rupa Lake": [84.1111, 28.1486],
      "Sarangkot": [83.9441, 28.2458],
      "World Peace Pagoda": [83.9448, 28.2003],
      "Devi's Falls": [83.9598, 28.1871],
      "Gupteshwor Mahadev Cave": [83.9592, 28.1875],
      "Pumdikot Shiva Statue": [83.9384, 28.1893],
      "Bindhyabasini Temple": [83.9832, 28.2335],
      "International Mountain Museum": [83.9858, 28.1946],
      "Mahendra Cave": [83.9805, 28.2676],
      "Bat Cave": [83.9825, 28.2696]
    };

    const isInsidePokharaBoundary = (lat, lng) => {
      return lat >= 28.1 && lat <= 28.3 && lng >= 83.8 && lng <= 84.15;
    };

    const clone = JSON.parse(JSON.stringify(geojson));
    clone.features = clone.features.map(f => {
      if (f.geometry && f.geometry.type === 'Point') {
        if (f.properties && f.properties.name) {
          f.properties.name = standardizeCaveName(f.properties.name);
        }

        let name = f.properties?.name;
        let coords = f.geometry.coordinates;
        let lng = coords[0];
        let lat = coords[1];

        // 1. Fix projection if it is in Mercator/UTM
        if (Math.abs(lng) > 180 || Math.abs(lat) > 90) {
          const wgs84 = mercatorToWgs84(lng, lat);
          lng = wgs84[0];
          lat = wgs84[1];
        }

        // 2. Validate against Pokhara boundary
        const inBoundary = isInsidePokharaBoundary(lat, lng);
        
        // 3. Force override check
        const verified = VERIFIED_COORDINATES[name];
        
        // Force override for Gupteshwor Mahadev Cave if coordinates don't match 28.1875, 83.9592
        const isGupteshwor = name === 'Gupteshwor Mahadev Cave';
        const needsGupteshworOverride = isGupteshwor && (Math.abs(lat - 28.1875) > 0.0001 || Math.abs(lng - 83.9592) > 0.0001);

        if (!inBoundary || needsGupteshworOverride || !lng || !lat) {
          console.warn("Coordinate mismatch detected for " + name);
          if (verified) {
            lng = verified[0];
            lat = verified[1];
          }
        }

        f.geometry.coordinates = [lng, lat];
        
        // Sync properties latitude and longitude
        if (f.properties) {
          f.properties.latitude = lat;
          f.properties.longitude = lng;
          // Clean name in description/address if any
          if (f.properties.description) {
            f.properties.description = f.properties.description
              .replace(/Gupteshwor Cave/g, 'Gupteshwor Mahadev Cave')
              .replace(/Mahendra Cavern/g, 'Mahendra Cave')
              .replace(/Bat Cavern/g, 'Bat Cave');
          }
        }
      }
      return f;
    });

    return clone;
  };

  // Fetch all GIS layers on mount
  useEffect(() => {
    const fetchLayer = async (filename, key) => {
      try {
        const response = await fetch(`data/${filename}`);
        if (!response.ok) throw new Error(`HTTP Error fetching ${filename}`);
        const data = await response.json();
        const cleanedData = cleanGeoJSON(data, key);
        setLayersData(prev => ({ ...prev, [key]: cleanedData }));
      } catch (err) {
        console.error(`Failed to load ${filename}:`, err);
      }
    };

    fetchLayer('tourist_places.geojson', 'tourist_places');
    fetchLayer('heritage_sites.geojson', 'heritage_sites');
    fetchLayer('hotels.geojson', 'hotels');
    fetchLayer('restaurants.geojson', 'restaurants');
    fetchLayer('lakes.geojson', 'lakes');
    fetchLayer('rivers.geojson', 'rivers');
    fetchLayer('roads.geojson', 'roads');
    fetchLayer('trekking_routes.geojson', 'trekking_routes');
    fetchLayer('pokhara_boundary.geojson', 'pokhara_boundary');
    fetchLayer('kaski_boundary.geojson', 'kaski_boundary');
    fetchLayer('gandaki_boundary.geojson', 'gandaki_boundary');
  }, []);

  // Sync theme changes
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSelectFeature = (feature, zoom = 15) => {
    setSelectedFeature(feature);
    setActiveTab('details');

    const map = mapRef.current;
    if (map && feature && feature.geometry) {
      const coords = feature.geometry.coordinates;
      let latlng;

      if (feature.geometry.type === 'Point') {
        latlng = [coords[1], coords[0]];
      } else if (feature.geometry.type === 'LineString') {
        // Zoom to the middle or start coordinates
        latlng = [coords[0][1], coords[0][0]];
      } else if (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon') {
        // Zoom to center (or fitbounds bounds)
        latlng = [coords[0][0][1], coords[0][0][0]];
      }

      if (latlng) {
        map.flyTo(latlng, zoom, {
          animate: true,
          duration: 1.5
        });
      }
    }
  };

  return (
    <div id="app-container">
      {/* Top Nav Header */}
      <header className="main-header">
        <div className="logo">
          <Compass className="logo-icon" size={28} />
          <div>
            <h1>Smart Tourism Map</h1>
            <p className="subtitle">Pokhara Metropolitan City, Nepal</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn-icon" onClick={toggleTheme} title="Toggle Theme">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="workspace">
        {/* Sidebar Component */}
        <Sidebar
          layersData={layersData}
          visibility={visibility}
          setVisibility={setVisibility}
          selectedFeature={selectedFeature}
          setSelectedFeature={setSelectedFeature}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onSelectFeature={handleSelectFeature}
          isMeasuring={isMeasuring}
          setIsMeasuring={setIsMeasuring}
          measurementPoints={measurementPoints}
          setMeasurementPoints={setMeasurementPoints}
          bufferFeature={bufferFeature}
          setBufferFeature={setBufferFeature}
          bufferDistance={bufferDistance}
          setBufferDistance={setBufferDistance}
          bufferGeometry={bufferGeometry}
          setBufferGeometry={setBufferGeometry}
          bufferResults={bufferResults}
          setBufferResults={setBufferResults}
          shapefileGeoJson={shapefileGeoJson}
          setShapefileGeoJson={setShapefileGeoJson}
          nearestPathResult={nearestPathResult}
          setNearestPathResult={setNearestPathResult}
        />

        {/* Map wrapper */}
        <div id="map-wrapper">
          <MapContainerComponent
            layersData={layersData}
            visibility={visibility}
            setVisibility={setVisibility}
            selectedFeature={selectedFeature}
            onSelectFeature={handleSelectFeature}
            mapRef={mapRef}
            isMeasuring={isMeasuring}
            measurementPoints={measurementPoints}
            setMeasurementPoints={setMeasurementPoints}
            bufferGeometry={bufferGeometry}
            shapefileGeoJson={shapefileGeoJson}
            nearestPathResult={nearestPathResult}
            baseMap={baseMap}
          />

          {/* Base Map Selector Overlay */}
          <BaseMapSelector baseMap={baseMap} setBaseMap={setBaseMap} />

          {/* Legend Overlay */}
          <Legend visibility={visibility} />
        </div>
      </main>
    </div>
  );
}

export default App;
