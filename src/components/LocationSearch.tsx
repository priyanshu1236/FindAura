import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LocationItem } from '../types/traffic';
import locationsData from '../data/locations.json';
import { Search, MapPin, Navigation, Shield, X } from 'lucide-react';

interface LocationSearchProps {
  onSelectLocation: (locationId: string) => void;
  selectedLocationId?: string | null;
}

export const LocationSearch: React.FC<LocationSearchProps> = ({ onSelectLocation }) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const locations: LocationItem[] = locationsData as LocationItem[];

  // Filter matching suggestions
  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();
    return locations.filter(loc => {
      if (loc.name.toLowerCase().includes(q)) return true;
      if (loc.id.toLowerCase().includes(q)) return true;
      if (loc.aliases && loc.aliases.some(a => a.toLowerCase().includes(q))) return true;
      return false;
    }).slice(0, 6);
  }, [query, locations]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item: LocationItem) => {
    onSelectLocation(item.id);
    setQuery(item.name);
    setIsOpen(false);
  };

  const clearSearch = () => {
    setQuery('');
    onSelectLocation('');
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: 340 }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        background: '#ffffff',
        border: '1px solid var(--border-strong)',
        borderRadius: 6,
        padding: '6px 12px',
        gap: 8,
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
      }}>
        <Search size={14} color="var(--text-muted)" />
        <input
          type="text"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search Nagpur junction, road, zone..."
          style={{
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--text-primary)',
            fontSize: 12,
            width: '100%',
            fontFamily: 'inherit'
          }}
        />
        {query && (
          <button
            onClick={clearSearch}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 0 }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          marginTop: 4,
          background: '#ffffff',
          border: '1px solid var(--border-strong)',
          borderRadius: 6,
          boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
          zIndex: 60,
          overflow: 'hidden'
        }}>
          {suggestions.map(item => (
            <div
              key={item.id}
              onClick={() => handleSelect(item)}
              style={{
                padding: '8px 12px',
                borderBottom: '1px solid var(--border-subtle)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                transition: 'background-color 0.15s ease'
              }}
              onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-active)')}
              onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              {item.type === 'jurisdiction' ? (
                <Shield size={14} color="#0284c7" style={{ flexShrink: 0 }} />
              ) : item.type === 'road' ? (
                <Navigation size={14} color="#d97706" style={{ flexShrink: 0 }} />
              ) : (
                <MapPin size={14} color="#059669" style={{ flexShrink: 0 }} />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.name}
                </span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {item.jurisdictionName} • ID: <code className="font-mono">{item.id}</code>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
