import React, { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, GeoJSON, ZoomControl, useMap, useMapEvents, Marker, Polyline, CircleMarker, LayersControl, Popup } from 'react-leaflet';
import PopupCard from './PopupCard';
import * as turf from '@turf/turf';

// Hook to link React mapRef state to actual Leaflet Map instance
function MapUpdater({ mapRef, layersData, visibility, shapefileGeoJson, nearestPathResult }) {
  const map = useMap();
  
  useEffect(() => {
    if (mapRef) {
      mapRef.current = map;
    }
  }, [map, mapRef]);

  // Dynamically fit map bounds to cover all visible features
  useEffect(() => {
    if (!layersData) return;
    
    const visibleBounds = [];
    
    // Query visible boundary and POI layers
    Object.keys(layersData).forEach(key => {
      if (visibility[key] && layersData[key]) {
        try {
          const layerGeojson = layersData[key];
          const tempLayer = L.geoJSON(layerGeojson);
          if (tempLayer.getBounds().isValid()) {
            visibleBounds.push(tempLayer.getBounds());
          }
        } catch (e) {
          console.warn("Bounds calculation failed for layer: " + key, e);
        }
      }
    });

    // Fit shapefile bounds
    if (shapefileGeoJson) {
      try {
        const tempLayer = L.geoJSON(shapefileGeoJson);
        if (tempLayer.getBounds().isValid()) {
          visibleBounds.push(tempLayer.getBounds());
        }
      } catch (e) {
        console.warn("Bounds calculation failed for shapefile", e);
      }
    }

    if (visibleBounds.length > 0) {
      const combinedBounds = visibleBounds.reduce((acc, bounds) => acc.extend(bounds));
      map.fitBounds(combinedBounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [layersData, visibility, map, shapefileGeoJson]);

  // Fit map bounds to nearest road path when it is computed
  useEffect(() => {
    if (nearestPathResult && nearestPathResult.path && nearestPathResult.path.length > 0) {
      try {
        const latlngs = nearestPathResult.path.map(c => [c[1], c[0]]);
        const bounds = L.latLngBounds(latlngs);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [80, 80], maxZoom: 16, animate: true, duration: 1.5 });
        }
      } catch (e) {
        console.warn("Bounds calculation failed for nearest path", e);
      }
    }
  }, [nearestPathResult, map]);

  return null;
}

// Hook to capture map click events for interactive distance measurements
function MapEventsHandler({ isMeasuring, onMapClick }) {
  useMapEvents({
    click(e) {
      if (isMeasuring) {
        onMapClick(e.latlng);
      }
    }
  });
  return null;
}

const MapContainerComponent = ({ layersData, visibility, setVisibility, selectedFeature, onSelectFeature, mapRef, isMeasuring, measurementPoints, setMeasurementPoints, bufferGeometry, shapefileGeoJson, nearestPathResult, baseMap }) => {
  const POKHARA_CENTER = [28.2096, 83.9856];
  const DEFAULT_ZOOM = 12;

  const handleMapClick = (latlng) => {
    setMeasurementPoints(prev => [...prev, [latlng.lat, latlng.lng]]);
  };

  // 10. FIX PROJECTION: Converts UTM or Web Mercator (EPSG:3857) to EPSG:4326
  const fixProjection = (geojson) => {
    if (!geojson) return null;
    
    const clone = JSON.parse(JSON.stringify(geojson));
    
    const convertCoords = (coords, type) => {
      if (type === 'Point') {
        if (Math.abs(coords[0]) > 180 || Math.abs(coords[1]) > 90) {
          return mercatorToWgs84(coords[0], coords[1]);
        }
        return coords;
      }
      if (type === 'LineString' || type === 'MultiPoint') {
        return coords.map(c => (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) ? mercatorToWgs84(c[0], c[1]) : c);
      }
      if (type === 'Polygon' || type === 'MultiLineString') {
        return coords.map(ring => ring.map(c => (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) ? mercatorToWgs84(c[0], c[1]) : c));
      }
      if (type === 'MultiPolygon') {
        return coords.map(poly => poly.map(ring => ring.map(c => (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) ? mercatorToWgs84(c[0], c[1]) : c)));
      }
      return coords;
    };
    
    const mercatorToWgs84 = (x, y) => {
      const lng = (x / 20037508.34) * 180;
      let lat = (y / 20037508.34) * 180;
      lat = (180 / Math.PI) * (2 * Math.atan(Math.exp((lat * Math.PI) / 180)) - Math.PI / 2);
      return [lng, lat];
    };

    clone.features = clone.features.map(f => {
      if (f.geometry) {
        f.geometry.coordinates = convertCoords(f.geometry.coordinates, f.geometry.type);
      }
      return f;
    });

    return clone;
  };

  // Custom marker generators for POI categories
  const createCustomIcon = (category) => {
    let iconHtml = '';
    let pinClass = 'custom-pin';
    
    if (category === 'Natural Attraction' || category === 'Tourist Attraction') {
      pinClass += ' pin-tourist';
      iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-camera"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;
    } else if (category === 'Heritage & Religious' || category === 'Heritage Sites') {
      pinClass += ' pin-heritage';
      iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-castle"><path d="M4 22v-4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M18 10V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v6"/><path d="M15 2v3"/><path d="M9 2v3"/><path d="M6 10H4a2 2 0 0 0-2 2v5h20v-5a2 2 0 0 0-2-2h-2"/><circle cx="12" cy="6" r="1"/></svg>`;
    } else if (category === 'Hotels') {
      pinClass += ' pin-hotel';
      iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-hotel"><path d="M18 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M12 18H8v-4h4z"/><path d="M16 10H8V6h8z"/></svg>`;
    } else if (category === 'Restaurants') {
      pinClass += ' pin-restaurant';
      iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-utensils"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v8c0 1.1.9 2 2 2h3c0-1.1-.9-2-2-2zm0 0v5"/></svg>`;
    }

    return L.divIcon({
      html: `<div class="${pinClass}">${iconHtml}</div>`,
      className: 'custom-div-icon',
      iconSize: [32, 32],
      iconAnchor: [16, 39],
      popupAnchor: [0, -45]
    });
  };

  // Bind features events
  const onEachFeature = (feature, layer) => {
    layer.on('click', () => {
      onSelectFeature(feature);
    });
  };

  const pointToLayer = (feature, latlng) => {
    const icon = createCustomIcon(feature.properties.category);
    return L.marker(latlng, { icon });
  };

  // Styling rules for specific GIS layers
  const getStyle = (layerKey) => {
    switch (layerKey) {
      case 'pokhara_boundary':
        return { color: 'red', weight: 2, dashArray: '6 4', fillOpacity: 0 };
      case 'kaski_boundary':
        return { color: 'blue', weight: 2, fillOpacity: 0 };
      case 'gandaki_boundary':
        return { color: 'purple', weight: 2, dashArray: '6 4', fillOpacity: 0 };
      case 'lakes':
        return { color: '#06b6d4', weight: 2, fillColor: '#06b6d4', fillOpacity: 0.35 };
      case 'rivers':
        return { color: '#3b82f6', weight: 3.5, opacity: 0.8 };
      case 'roads':
        return { color: '#94a3b8', weight: 2.5, opacity: 0.6 };
      case 'trekking_routes':
        return { color: '#10b981', weight: 4, opacity: 0.8, dashArray: '6, 6' };
      default:
        return { color: '#ffffff', weight: 1 };
    }
  };

  const layerKeys = [
    'tourist_places', 'heritage_sites', 'hotels', 'restaurants',
    'rivers', 'roads', 'trekking_routes',
    'pokhara_boundary', 'kaski_boundary', 'gandaki_boundary'
  ];

  const BASE_MAPS = {
    osm: {
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    },
    satellite: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
    },
    topo: {
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution: 'Map data: &copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
    }
  };

  const activeMapConfig = BASE_MAPS[baseMap] || BASE_MAPS.osm;

  return (
    <MapContainer
      center={POKHARA_CENTER}
      zoom={DEFAULT_ZOOM}
      zoomControl={false}
      scrollWheelZoom={true}
    >
      {/* Active Base Map Layer */}
      <TileLayer
        key={baseMap}
        url={activeMapConfig.url}
        attribution={activeMapConfig.attribution}
      />

      {/* Dynamic Overlays */}
      {layerKeys.map(key => {
        const data = layersData[key];
        if (!data || !visibility[key]) return null;

        const projectedData = fixProjection(data);
        return (
          <GeoJSON
            key={key + '-' + (projectedData.features ? projectedData.features.length : 0)}
            data={projectedData}
            style={() => getStyle(key)}
            pointToLayer={pointToLayer}
            onEachFeature={onEachFeature}
          >
            {projectedData.features.map(f => {
              if (f.geometry.type !== 'Point') return null;
              const coords = f.geometry.coordinates;
              return (
                <PopupCard
                  key={f.properties.id}
                  position={[coords[1], coords[0]]}
                  properties={f.properties}
                  onSelectFeature={() => onSelectFeature(f)}
                />
              );
            })}
          </GeoJSON>
        );
      })}

      {/* Uploaded GeoJSON Layer */}
      {shapefileGeoJson && (
        <GeoJSON
          key={`geojson-visualizer-${JSON.stringify(shapefileGeoJson).length}`}
          data={shapefileGeoJson}
          style={{
            color: '#e11d48',
            weight: 3,
            fillColor: '#fda4af',
            fillOpacity: 0.4
          }}
          onEachFeature={(feature, layer) => {
            const name = feature.properties?.name || feature.properties?.NAME || 'GeoJSON Feature';
            let desc = '';
            if (feature.properties) {
              desc = Object.entries(feature.properties)
                .map(([k, v]) => `<strong>${k}:</strong> ${v}`)
                .join('<br/>');
            }
            layer.bindPopup(`<strong>${name}</strong><br/><div style="max-height: 100px; overflow-y:auto; font-size:0.75rem; color:var(--text-main);">${desc || 'No attributes'}</div>`);
          }}
        />
      )}

      <ZoomControl position="bottomright" />
      
      {/* Map click listener for distance measuring */}
      <MapEventsHandler isMeasuring={isMeasuring} onMapClick={handleMapClick} />

      {/* Measurement Path Line */}
      {measurementPoints && measurementPoints.length > 1 && (
        <Polyline
          positions={measurementPoints}
          color="#f59e0b"
          weight={4}
          dashArray="5, 5"
        />
      )}

      {/* Measurement Click Markers */}
      {measurementPoints && measurementPoints.map((pt, idx) => (
        <CircleMarker
          key={idx}
          center={pt}
          radius={6}
          pathOptions={{ fillColor: '#f59e0b', color: '#ffffff', weight: 2, fillOpacity: 1 }}
        />
      ))}

      {/* Buffer Zone Polygon */}
      {bufferGeometry && (
        <GeoJSON
          key="buffer-zone"
          data={bufferGeometry}
          style={{
            color: '#ef4444',
            weight: 1.5,
            fillColor: '#ef4444',
            fillOpacity: 0.15,
            dashArray: '4, 4'
          }}
        />
      )}

      {/* Shortest Road Path Analysis rendering */}
      {nearestPathResult && nearestPathResult.path && (() => {
        const positions = nearestPathResult.path.map(c => [c[1], c[0]]);
        const originCoords = nearestPathResult.origin.geometry.coordinates;
        const destCoords = nearestPathResult.destination.geometry.coordinates;
        return (
          <>
            <Polyline
              positions={positions}
              color="#10b981"
              weight={6}
              opacity={0.9}
            >
              <Popup>
                <div style={{ padding: '4px', fontSize: '0.8rem', color: 'var(--text-main)' }}>
                  <strong style={{ color: 'var(--accent-success)' }}>🚗 Shortest Road Route</strong><br/>
                  <strong>From:</strong> {nearestPathResult.origin.properties.name}<br/>
                  <strong>To:</strong> {nearestPathResult.destination.properties.name}<br/>
                  <strong>Distance:</strong> {nearestPathResult.distanceKm.toFixed(2)} km
                  {nearestPathResult.roads && nearestPathResult.roads.length > 0 && (
                    <div><strong>Via:</strong> {nearestPathResult.roads.join(', ')}</div>
                  )}
                </div>
              </Popup>
            </Polyline>
            <CircleMarker
              center={[originCoords[1], originCoords[0]]}
              radius={8}
              pathOptions={{ fillColor: '#6366f1', color: '#ffffff', weight: 2, fillOpacity: 1 }}
            />
            <CircleMarker
              center={[destCoords[1], destCoords[0]]}
              radius={8}
              pathOptions={{ fillColor: '#10b981', color: '#ffffff', weight: 2, fillOpacity: 1 }}
            />
          </>
        );
      })()}

      {/* Map orchestrator updater */}
      <MapUpdater mapRef={mapRef} layersData={layersData} visibility={visibility} shapefileGeoJson={shapefileGeoJson} nearestPathResult={nearestPathResult} />
    </MapContainer>
  );
};

export default MapContainerComponent;
