import React, { useState, useEffect } from 'react';
import { Compass, Layers, Info, Search, ChevronDown, Camera, Landmark, Route, Hotel, Utensils, Check, HelpCircle, MapPin, Navigation } from 'lucide-react';
import SearchBar from './SearchBar';
import LayerControl from './LayerControl';
import * as turf from '@turf/turf';
import { findShortestPath, findShortestPathORS } from '../utils/routingHelper';

const Sidebar = ({
  layersData,
  visibility,
  setVisibility,
  selectedFeature,
  setSelectedFeature,
  activeTab,
  setActiveTab,
  onSelectFeature,
  isMeasuring,
  setIsMeasuring,
  measurementPoints,
  setMeasurementPoints,
  bufferFeature,
  setBufferFeature,
  bufferDistance,
  setBufferDistance,
  bufferGeometry,
  setBufferGeometry,
  bufferResults,
  setBufferResults,
  shapefileGeoJson,
  setShapefileGeoJson,
  nearestPathResult,
  setNearestPathResult
}) => {
  // Accordion open/close state for directory
  const [expanded, setExpanded] = useState({
    tourist_places: true,
    heritage_sites: false,
    hotels: false,
    restaurants: false,
    trekking_routes: false
  });

  // Local state for select dropdown in Buffer tool
  const [selectedBufferCenterId, setSelectedBufferCenterId] = useState('');

  const toggleExpand = (key) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Compile list of all searchable points for the buffer center dropdown
  const getAllPoints = () => {
    const list = [];
    const keys = ['tourist_places', 'heritage_sites', 'hotels', 'restaurants'];
    keys.forEach(key => {
      if (layersData[key] && layersData[key].features) {
        layersData[key].features.forEach(f => {
          list.push(f);
        });
      }
    });
    return list;
  };

  const allPoints = getAllPoints();

  // Sync selected buffer center id when selectedFeature changes
  useEffect(() => {
    if (selectedFeature && selectedFeature.geometry && selectedFeature.geometry.type === 'Point') {
      setSelectedBufferCenterId(selectedFeature.properties.id || '');
    }
  }, [selectedFeature]);

  // Handle Buffer generation
  const handleGenerateBuffer = (centerFeat, distance) => {
    if (!centerFeat || !centerFeat.geometry) return;
    
    // Clear measurement if active
    setIsMeasuring(false);

    const centerCoords = centerFeat.geometry.coordinates;
    const centerPoint = turf.point(centerCoords);
    
    // Create Turf buffer
    // Turf buffer expects distance in kilometers (or units parameter)
    const buffered = turf.buffer(centerPoint, distance / 1000, { units: 'kilometers' });
    
    setBufferFeature(centerFeat);
    setBufferGeometry(buffered);

    // Find nearby features
    const results = [];
    const keys = ['tourist_places', 'heritage_sites', 'hotels', 'restaurants'];
    keys.forEach(key => {
      if (layersData[key] && layersData[key].features) {
        layersData[key].features.forEach(f => {
          // Skip the center feature
          if (f.properties.id === centerFeat.properties.id) return;

          if (f.geometry && f.geometry.type === 'Point') {
            const ptCoords = f.geometry.coordinates;
            const pt = turf.point(ptCoords);
            
            // Check containment
            const isInside = turf.booleanPointInPolygon(pt, buffered);
            if (isInside) {
              // Calculate real distance
              const dist = turf.distance(centerPoint, pt, { units: 'meters' });
              results.push({
                feature: f,
                distance: dist,
                layerKey: key
              });
            }
          }
        });
      }
    });

    // Sort by distance ascending
    results.sort((a, b) => a.distance - b.distance);
    setBufferResults(results);
  };

  const handleBufferClick = () => {
    let centerFeat = null;
    if (selectedBufferCenterId) {
      centerFeat = allPoints.find(p => p.properties.id === selectedBufferCenterId);
    } else if (selectedFeature && selectedFeature.geometry && selectedFeature.geometry.type === 'Point') {
      centerFeat = selectedFeature;
    }

    if (!centerFeat) {
      alert('Please select a reference location for the buffer analysis.');
      return;
    }

    handleGenerateBuffer(centerFeat, bufferDistance);
  };

  const handleClearBuffer = () => {
    setBufferFeature(null);
    setBufferGeometry(null);
    setBufferResults([]);
  };

  const handleGeoJsonUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        
        if (!parsed || typeof parsed !== 'object') {
          throw new Error("Invalid file content: Not a valid JSON object.");
        }
        
        setShapefileGeoJson(parsed);
      } catch (err) {
        console.error('Error parsing GeoJSON:', err);
        alert(`Failed to parse GeoJSON file: ${err.message || 'Check the file format.'}`);
      }
    };
    reader.onerror = () => {
      alert("Failed to read file.");
    };
    reader.readAsText(file);
  };

  const handleClearShapefile = () => {
    setShapefileGeoJson(null);
  };

  // SHORTEST PATH ANALYSIS — Route on road network
  const [routingStartId, setRoutingStartId] = useState('');
  const [routingEndId, setRoutingEndId] = useState('');

  // Sync routingStartId when selectedFeature changes
  useEffect(() => {
    if (selectedFeature && selectedFeature.geometry && selectedFeature.geometry.type === 'Point') {
      setRoutingStartId(selectedFeature.properties.id || '');
    }
  }, [selectedFeature]);

  const handleFindShortestPath = async (startFeat, endFeat) => {
    if (!startFeat || !startFeat.geometry || startFeat.geometry.type !== 'Point') {
      alert('Please select a valid starting point.');
      return;
    }
    if (!endFeat || !endFeat.geometry || endFeat.geometry.type !== 'Point') {
      alert('Please select a valid destination point.');
      return;
    }

    // Try OpenRouteService real-time routing first
    let result = await findShortestPathORS(startFeat, endFeat);
    
    // If ORS failed or rate-limited, fall back to offline local Dijkstra routing
    if (!result) {
      console.log("Using local offline Dijkstra route fallback...");
      const roadsData = layersData.roads;
      if (!roadsData || !roadsData.features || roadsData.features.length === 0) {
        alert('Road network data not loaded. Ensure the roads layer is visible.');
        return;
      }
      result = findShortestPath(startFeat, endFeat, roadsData);
    }

    if (!result) {
      alert('Could not find a path along the road network between these locations.');
      return;
    }

    setNearestPathResult({
      origin: startFeat,
      destination: endFeat,
      path: result.path,
      distanceKm: result.distanceKm,
      durationMin: result.durationMin || null,
      roads: result.roads,
      isRealRoute: !!result.isRealRoute
    });
  };

  const handleClearNearestPath = () => setNearestPathResult(null);

  // Calculate cumulative measured distance
  const getMeasuredDistance = () => {
    if (measurementPoints.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < measurementPoints.length - 1; i++) {
      const from = turf.point([measurementPoints[i][1], measurementPoints[i][0]]);
      const to = turf.point([measurementPoints[i+1][1], measurementPoints[i+1][0]]);
      total += turf.distance(from, to, { units: 'kilometers' });
    }
    return total;
  };

  const measuredDistance = getMeasuredDistance();

  const handleStartMeasuring = () => {
    // Clear buffer if any
    handleClearBuffer();
    setIsMeasuring(true);
    setMeasurementPoints([]);
  };

  const handleStopMeasuring = () => {
    setIsMeasuring(false);
  };

  const handleClearMeasurement = () => {
    setMeasurementPoints([]);
  };

  // Directory lists helper
  const renderDirectoryList = (layerKey, badgeText, badgeClassModifier) => {
    const data = layersData[layerKey];
    if (!data || !data.features || data.features.length === 0) {
      return <div className="list-item" style={{ color: 'var(--text-muted)' }}>Loading items...</div>;
    }
    return data.features.map((feature, idx) => (
      <div
        key={feature.properties.id || idx}
        className="list-item"
        onClick={() => onSelectFeature(feature)}
      >
        <span>{feature.properties.name}</span>
        <span className={`badge ${badgeClassModifier}`}>{badgeText}</span>
      </div>
    ));
  };

  // Get details badge style
  const getBadgeClass = (category) => {
    if (category === 'Natural Attraction' || category === 'Tourist Attraction') return 'details-badge details-badge-tourist';
    if (category === 'Heritage & Religious' || category === 'Heritage Sites') return 'details-badge details-badge-heritage';
    if (category === 'Hotels') return 'details-badge details-badge-hotel';
    if (category === 'Restaurants') return 'details-badge details-badge-restaurant';
    return 'details-badge';
  };

  return (
    <div id="sidebar">
      {/* Sidebar Navigation Tabs */}
      <div className="sidebar-tabs">
        <button
          className={`tab-btn ${activeTab === 'explore' ? 'active' : ''}`}
          onClick={() => setActiveTab('explore')}
        >
          <Compass size={16} /> Explore
        </button>
        <button
          className={`tab-btn ${activeTab === 'gis' ? 'active' : ''}`}
          onClick={() => setActiveTab('gis')}
        >
          <Layers size={16} /> GIS Tools
        </button>
        <button
          className={`tab-btn ${activeTab === 'details' ? 'active' : ''}`}
          onClick={() => setActiveTab('details')}
          disabled={!selectedFeature}
        >
          <Info size={16} /> Info
        </button>
      </div>

      <div className="tab-content-container">
        {/* EXPLORE TAB CONTENT */}
        <div className={`tab-content ${activeTab === 'explore' ? 'active' : ''}`}>
          {/* Real-time autocomplete search */}
          <SearchBar layersData={layersData} onSelectFeature={onSelectFeature} />

          {/* Dynamic checkbox controls */}
          <LayerControl visibility={visibility} setVisibility={setVisibility} />

          {/* Directory Listings Accordion */}
          <div className="card">
            <h3>Destinations Directory</h3>
            <div className="directory-container">
              {/* Natural / Tourist Places Accordion */}
              <div className="accordion-item">
                <button
                  className={`accordion-header ${expanded.tourist_places ? 'active' : ''}`}
                  onClick={() => toggleExpand('tourist_places')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Camera size={14} style={{ color: 'var(--color-tourist)' }} /> Tourist Places
                  </span>
                  <ChevronDown className="arrow" size={14} />
                </button>
                {expanded.tourist_places && (
                  <div className="accordion-panel">
                    {renderDirectoryList('tourist_places', 'Tourist', 'details-badge-tourist')}
                  </div>
                )}
              </div>

              {/* Heritage Sites Accordion */}
              <div className="accordion-item">
                <button
                  className={`accordion-header ${expanded.heritage_sites ? 'active' : ''}`}
                  onClick={() => toggleExpand('heritage_sites')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Landmark size={14} style={{ color: 'var(--color-heritage)' }} /> Heritage & Religious
                  </span>
                  <ChevronDown className="arrow" size={14} />
                </button>
                {expanded.heritage_sites && (
                  <div className="accordion-panel">
                    {renderDirectoryList('heritage_sites', 'Heritage', 'details-badge-heritage')}
                  </div>
                )}
              </div>

              {/* Trekking Routes Accordion */}
              <div className="accordion-item">
                <button
                  className={`accordion-header ${expanded.trekking_routes ? 'active' : ''}`}
                  onClick={() => toggleExpand('trekking_routes')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Route size={14} style={{ color: 'var(--color-trekking)' }} /> Trekking Trails
                  </span>
                  <ChevronDown className="arrow" size={14} />
                </button>
                {expanded.trekking_routes && (
                  <div className="accordion-panel">
                    {renderDirectoryList('trekking_routes', 'Trail', 'details-badge-trekking')}
                  </div>
                )}
              </div>

              {/* Hotels Accordion */}
              <div className="accordion-item">
                <button
                  className={`accordion-header ${expanded.hotels ? 'active' : ''}`}
                  onClick={() => toggleExpand('hotels')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Hotel size={14} style={{ color: 'var(--color-hotel)' }} /> Hotels
                  </span>
                  <ChevronDown className="arrow" size={14} />
                </button>
                {expanded.hotels && (
                  <div className="accordion-panel">
                    {renderDirectoryList('hotels', 'Hotel', 'details-badge-hotel')}
                  </div>
                )}
              </div>

              {/* Restaurants Accordion */}
              <div className="accordion-item">
                <button
                  className={`accordion-header ${expanded.restaurants ? 'active' : ''}`}
                  onClick={() => toggleExpand('restaurants')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Utensils size={14} style={{ color: 'var(--color-restaurant)' }} /> Restaurants
                  </span>
                  <ChevronDown className="arrow" size={14} />
                </button>
                {expanded.restaurants && (
                  <div className="accordion-panel">
                    {renderDirectoryList('restaurants', 'Restaurant', 'details-badge-restaurant')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* GIS TOOLS TAB CONTENT */}
        <div className={`tab-content ${activeTab === 'gis' ? 'active' : ''}`}>
          {/* Distance Measuring Tool */}
          <div className="card">
            <h3>Distance Measuring Tool</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Measure point-to-point distances interactively on the map.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              {!isMeasuring ? (
                <button
                  className="btn-icon"
                  style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', background: 'var(--accent-primary)', border: 'none' }}
                  onClick={handleStartMeasuring}
                >
                  Start Measuring
                </button>
              ) : (
                <button
                  className="btn-icon"
                  style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', background: 'var(--accent-success)', border: 'none' }}
                  onClick={handleStopMeasuring}
                >
                  <Check size={14} /> Measuring... (Click Map)
                </button>
              )}
              <button
                className="btn-icon"
                style={{ padding: '10px' }}
                disabled={measurementPoints.length === 0}
                onClick={handleClearMeasurement}
              >
                Reset
              </button>
            </div>

            {measurementPoints.length > 0 && (
              <div style={{ padding: '10px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>Points Clicked:</span>
                  <strong>{measurementPoints.length}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Distance:</span>
                  <strong style={{ color: 'var(--accent-secondary)' }}>{measuredDistance.toFixed(2)} km</strong>
                </div>
              </div>
            )}
          </div>

          {/* Buffer Zone Analysis Tool */}
          <div className="card">
            <h3>Buffer Zone Analysis</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Generate a proximity buffer around a location to discover neighboring services.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Center Location:
                </label>
                <select
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'rgba(0,0,0,0.3)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem'
                  }}
                  value={selectedBufferCenterId}
                  onChange={(e) => setSelectedBufferCenterId(e.target.value)}
                >
                  <option value="">-- Choose reference point --</option>
                  {allPoints.map((p, idx) => (
                    <option key={p.properties.id || idx} value={p.properties.id}>
                      {p.properties.name} ({p.properties.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Buffer Radius (meters):
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    min="50"
                    max="5000"
                    step="50"
                    style={{
                      flex: '1',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'rgba(0,0,0,0.3)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem'
                    }}
                    value={bufferDistance}
                    onChange={(e) => setBufferDistance(Number(e.target.value))}
                  />
                  <button
                    className="btn-icon"
                    style={{ background: 'var(--accent-primary)', color: 'white', border: 'none', padding: '0 15px', fontWeight: '500' }}
                    onClick={handleBufferClick}
                  >
                    Analyze
                  </button>
                  {bufferGeometry && (
                    <button
                      className="btn-icon"
                      style={{ padding: '0 12px' }}
                      onClick={handleClearBuffer}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Buffer Results */}
            {bufferGeometry && bufferFeature && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                <div style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                  Nearby services within <strong>{bufferDistance}m</strong> of <span style={{ color: 'var(--accent-secondary)' }}>{bufferFeature.properties.name}</span>:
                </div>
                <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {bufferResults.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '15px 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      No other places found within this radius.
                    </div>
                  ) : (
                    bufferResults.map((item, idx) => (
                      <div
                        key={item.feature.properties.id || idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '6px 8px',
                          background: 'rgba(255,255,255,0.02)',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          cursor: 'pointer'
                        }}
                        onClick={() => onSelectFeature(item.feature)}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '500' }}>{item.feature.properties.name}</span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{item.feature.properties.category}</span>
                        </div>
                        <span style={{ fontWeight: '600', color: 'var(--accent-success)' }}>{item.distance.toFixed(0)}m</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Nearest Path Analysis Tool */}
          <div className="card">
            <h3><Navigation size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />Shortest Road Path</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Find the shortest driving/walking path between any two locations using the Pokhara road network.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Start Location:
                </label>
                <select
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'rgba(0,0,0,0.3)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem'
                  }}
                  value={routingStartId}
                  onChange={e => setRoutingStartId(e.target.value)}
                >
                  <option value="">-- Choose start point --</option>
                  {allPoints.map((p, idx) => (
                    <option key={p.properties.id || idx} value={p.properties.id}>
                      {p.properties.name} ({p.properties.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Destination:
                </label>
                <select
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'rgba(0,0,0,0.3)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem'
                  }}
                  value={routingEndId}
                  onChange={e => setRoutingEndId(e.target.value)}
                >
                  <option value="">-- Choose destination --</option>
                  {allPoints.map((p, idx) => (
                    <option key={p.properties.id || idx} value={p.properties.id}>
                      {p.properties.name} ({p.properties.category})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn-icon"
                  style={{ flex: '1', padding: '10px', background: 'var(--accent-primary)', border: 'none', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  onClick={() => {
                    const startFeat = allPoints.find(p => p.properties.id === routingStartId);
                    const endFeat = allPoints.find(p => p.properties.id === routingEndId);
                    handleFindShortestPath(startFeat, endFeat);
                  }}
                >
                  <Navigation size={14} /> Calculate Route
                </button>
                {nearestPathResult && (
                  <button
                    className="btn-icon"
                    style={{ padding: '0 14px' }}
                    onClick={handleClearNearestPath}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {nearestPathResult && (
              <div style={{ padding: '12px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '8px', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontWeight: '600', color: 'var(--accent-success)' }}>✅ Route Found</span>
                  <span style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px', background: nearestPathResult.isRealRoute ? 'rgba(59,130,246,0.15)' : 'rgba(245,158,11,0.15)', color: nearestPathResult.isRealRoute ? '#60a5fa' : '#fbbf24', border: nearestPathResult.isRealRoute ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(245,158,11,0.3)' }}>
                    {nearestPathResult.isRealRoute ? 'OpenRouteService API' : 'Local Dijkstra (Fallback)'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>From:</span>
                  <strong>{nearestPathResult.origin.properties.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>To:</span>
                  <strong>{nearestPathResult.destination.properties.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>Distance:</span>
                  <strong style={{ color: 'var(--accent-primary)' }}>{nearestPathResult.distanceKm.toFixed(2)} km</strong>
                </div>
                {nearestPathResult.durationMin && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span>Est. Travel Time:</span>
                    <strong style={{ color: 'var(--accent-secondary)' }}>{nearestPathResult.durationMin.toFixed(1)} mins</strong>
                  </div>
                )}
                {nearestPathResult.roads && nearestPathResult.roads.length > 0 && (
                  <div style={{ marginTop: '6px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    <strong>Route via:</strong> {nearestPathResult.roads.join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* GeoJSON Visualizer Tool */}
          <div className="card">
            <h3>GeoJSON Visualizer</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Upload a <strong>.geojson</strong> or <strong>.json</strong> file to visualize its features immediately on the map.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
              <div>
                <input
                  type="file"
                  accept=".geojson,.json"
                  style={{
                    width: '100%',
                    padding: '8px',
                    borderRadius: '8px',
                    border: '1px dashed var(--border-color)',
                    background: 'rgba(0,0,0,0.1)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                  onChange={handleGeoJsonUpload}
                />
              </div>

              {shapefileGeoJson && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn-icon"
                    style={{ flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', background: 'var(--accent-danger)', border: 'none', color: 'white' }}
                    onClick={handleClearShapefile}
                  >
                    Clear GeoJSON
                  </button>
                </div>
              )}
            </div>

            {shapefileGeoJson && shapefileGeoJson.features && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                <div style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                  Features loaded: <strong>{shapefileGeoJson.features.length}</strong>
                </div>
                <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {shapefileGeoJson.features.map((feat, idx) => {
                    const name = feat.properties?.name || feat.properties?.NAME || `Feature #${idx + 1}`;
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: '6px 8px',
                          background: 'rgba(255,255,255,0.02)',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                        onClick={() => {
                          onSelectFeature(feat);
                        }}
                      >
                        <span style={{ fontWeight: '500' }}>{name}</span>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{feat.geometry.type}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* DETAILS INFO TAB CONTENT */}
        <div className={`tab-content ${activeTab === 'details' ? 'active' : ''}`}>
          {selectedFeature ? (
            <div className="card" style={{ padding: '0', overflow: 'hidden', background: 'transparent', border: 'none' }}>
              <div style={{ padding: '15px' }}>
                <div className="details-title-container">
                  <h2 className="details-title">{selectedFeature.properties.name}</h2>
                  <span className={getBadgeClass(selectedFeature.properties.category)}>
                    {selectedFeature.properties.category || 'POI'}
                  </span>
                </div>

                <p className="details-desc">
                  {selectedFeature.properties.description || 'No description available for this destination.'}
                </p>

                <div className="details-list-grid">
                  {selectedFeature.properties.rating && (
                    <div className="details-grid-item">
                      <strong>Rating:</strong>
                      <span>⭐ {selectedFeature.properties.rating} / 5.0</span>
                    </div>
                  )}
                  {selectedFeature.properties.address && (
                    <div className="details-grid-item">
                      <strong>Address:</strong>
                      <span>{selectedFeature.properties.address}</span>
                    </div>
                  )}
                  {selectedFeature.properties.opening_hours && (
                    <div className="details-grid-item">
                      <strong>Opening Hours:</strong>
                      <span>{selectedFeature.properties.opening_hours}</span>
                    </div>
                  )}
                  {selectedFeature.properties.latitude && selectedFeature.properties.longitude && (
                    <div className="details-grid-item">
                      <strong>Coordinates:</strong>
                      <span>{selectedFeature.properties.latitude.toFixed(5)}, {selectedFeature.properties.longitude.toFixed(5)}</span>
                    </div>
                  )}
                </div>

                {selectedFeature.geometry && selectedFeature.geometry.type === 'Point' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '15px' }}>
                    <button
                      className="btn-icon"
                      style={{
                        width: '100%',
                        background: 'rgba(139, 92, 246, 0.1)',
                        border: '1px solid rgba(139, 92, 246, 0.3)',
                        color: 'var(--accent-primary)',
                        padding: '10px',
                        fontSize: '0.8rem',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                      onClick={() => {
                        setActiveTab('gis');
                        setSelectedBufferCenterId(selectedFeature.properties.id || '');
                      }}
                    >
                      <Layers size={14} /> Run Proximity Buffer Analysis
                    </button>
                    <button
                      className="btn-icon"
                      style={{
                        width: '100%',
                        background: 'rgba(16, 185, 129, 0.1)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        color: 'var(--accent-success)',
                        padding: '10px',
                        fontSize: '0.8rem',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                      onClick={() => {
                        const isPhewa = selectedFeature.properties.id === 'tourist_1';
                        const targetId = isPhewa ? 'tourist_7' : 'tourist_1';
                        const targetFeat = allPoints.find(p => p.properties.id === targetId);
                        
                        if (targetFeat) {
                          setRoutingStartId(selectedFeature.properties.id);
                          setRoutingEndId(targetFeat.properties.id);
                          handleFindShortestPath(selectedFeature, targetFeat);
                          setActiveTab('gis');
                        } else {
                          setRoutingStartId(selectedFeature.properties.id);
                          setActiveTab('gis');
                        }
                      }}
                    >
                      <Navigation size={14} /> {selectedFeature.properties.id === 'tourist_1' ? "Route to Devi's Falls 🚗" : selectedFeature.properties.id === 'tourist_7' ? "Route to Phewa Lake 🚗" : "Find road route from here 🚗"}
                    </button>
                  </div>
                )}

                <button
                  className="btn-icon"
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    border: '1px solid var(--border-color)',
                    padding: '10px',
                    fontSize: '0.8rem',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                  onClick={() => {
                    setSelectedFeature(null);
                    setActiveTab('explore');
                  }}
                >
                  Back to Explore
                </button>
              </div>
            </div>
          ) : (
            <div className="details-placeholder">
              <Compass size={40} style={{ color: 'var(--text-muted)', marginBottom: '10px' }} />
              <h4>No Destination Selected</h4>
              <p style={{ fontSize: '0.8rem', marginTop: '5px' }}>
                Select a point of interest on the map or use search to view detailed description and coordinates.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
