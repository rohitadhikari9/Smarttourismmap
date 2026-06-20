import React from 'react';
import { Popup } from 'react-leaflet';
import { ArrowRight } from 'lucide-react';
import { getImageForPlace } from '../utils/imageHelper';

const PopupCard = ({ position, properties, onSelectFeature }) => {
  const { name, category, description, image_url, latitude, longitude, address } = properties;

  return (
    <Popup position={position} className="custom-popup" offset={[0, -38]}>
      <div className="custom-popup-card" style={{ padding: '12px', width: '250px' }}>
        {/* Name */}
        <h4 style={{ margin: '0 0 2px 0', fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)' }}>
          {name}
        </h4>
        
        {/* Category */}
        <div style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--accent-secondary)', textTransform: 'uppercase', marginBottom: '6px' }}>
          {category}
        </div>
        
        {/* Description */}
        <p style={{ margin: '0 0 8px 0', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
          {description || 'No description available.'}
        </p>

        {/* Coordinates and Address */}
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <div><strong>Lat:</strong> {latitude !== undefined && latitude !== null ? latitude.toFixed(4) : 'N/A'}</div>
          <div><strong>Lng:</strong> {longitude !== undefined && longitude !== null ? longitude.toFixed(4) : 'N/A'}</div>
          <div style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}><strong>Address:</strong> {address || 'Pokhara, Nepal'}</div>
        </div>

        {/* Photo */}
        <img 
          src={getImageForPlace(name, category, image_url)} 
          alt={name} 
          style={{ width: '100%', height: '110px', objectFit: 'cover', borderRadius: '6px', marginTop: '4px' }}
          onError={(e) => {
            e.target.src = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=400&q=80';
          }}
        />

        {/* Action button */}
        <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '8px', paddingTop: '6px', textAlign: 'right' }}>
          <button 
            className="popup-more-btn" 
            onClick={(e) => {
              e.stopPropagation();
              onSelectFeature();
            }}
            style={{ background: 'none', border: 'none', padding: '0', display: 'inline-flex', alignItems: 'center', gap: '2px', cursor: 'pointer', fontSize: '0.72rem', color: 'var(--accent-secondary)' }}
          >
            More Details <ArrowRight size={10} />
          </button>
        </div>
      </div>
    </Popup>
  );
};

export default PopupCard;
