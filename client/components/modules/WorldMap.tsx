'use client';
import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import { useTranslation } from 'react-i18next';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

interface GeoPoint {
  country: string;
  agentCount: number;
  totalCommission?: number;
  conversionRate?: number;
  totalApplications?: number;
}

// Simple ISO country name → centroid lookup (top-40 countries for agents)
const COUNTRY_COORDS: Record<string, [number, number]> = {
  'China': [104.1954, 35.8617], 'Malaysia': [109.6979, 4.2105],
  'India': [78.9629, 20.5937], 'Vietnam': [108.2772, 14.0583],
  'Indonesia': [113.9213, -0.7893], 'Nigeria': [8.6753, 9.082],
  'Pakistan': [69.3451, 30.3753], 'Bangladesh': [90.3563, 23.685],
  'Ghana': [-1.0232, 7.9465], 'Kenya': [37.9062, -0.0236],
  'United Kingdom': [-3.436, 55.378], 'United States': [-95.7129, 37.0902],
  'Canada': [-96.8147, 56.1304], 'Australia': [133.7751, -25.2744],
  'South Korea': [127.7669, 35.9078], 'Japan': [138.2529, 36.2048],
  'Egypt': [30.8025, 26.8206], 'Saudi Arabia': [45.0792, 23.8859],
  'UAE': [53.8478, 23.4241], 'Turkey': [35.2433, 38.9637],
  'Brazil': [-51.9253, -14.235], 'Mexico': [-102.5528, 23.6345],
  'South Africa': [22.9375, -30.5595], 'Ethiopia': [40.4897, 9.145],
  'Tanzania': [34.8888, -6.369], 'Zimbabwe': [29.1549, -19.0154],
  'Zambia': [27.8493, -13.1339], 'Cameroon': [12.3547, 7.3697],
  'Uganda': [32.29, 1.3733], 'Iran': [53.688, 32.4279],
  'Kazakhstan': [66.9237, 48.0196], 'Uzbekistan': [64.5853, 41.3775],
  'Myanmar': [95.956, 16.8661], 'Thailand': [100.9925, 15.87],
  'Philippines': [121.774, 12.8797], 'Sri Lanka': [80.7718, 7.8731],
  'Nepal': [84.124, 28.3949], 'Morocco': [-7.0926, 31.7917],
};

export default function WorldMap({ geoData }: { geoData: GeoPoint[] }) {
  const { t } = useTranslation();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (map.current || !mapContainer.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [20, 15],
      zoom: 1.4,
      attributionControl: false,
    });

    map.current.on('load', () => {
      if (!map.current) return;

      // Add GeoJSON source for agent clusters
      const features: GeoJSON.Feature[] = geoData
        .filter((d) => COUNTRY_COORDS[d.country])
        .map((d) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: COUNTRY_COORDS[d.country],
          },
          properties: {
            country: d.country,
            agentCount: d.agentCount,
            totalCommission: d.totalCommission || 0,
            conversionRate: d.conversionRate || 0,
          },
        }));

      map.current.addSource('agents', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features },
      });

      // Bubble layer: size = agentCount
      map.current.addLayer({
        id: 'agent-bubbles',
        type: 'circle',
        source: 'agents',
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['get', 'agentCount'],
            1, 8, 5, 16, 20, 30, 50, 48,
          ],
          'circle-color': '#2563EB',
          'circle-opacity': 0.7,
          'circle-stroke-color': '#fff',
          'circle-stroke-width': 2,
        },
      });

      // Label layer
      map.current.addLayer({
        id: 'agent-labels',
        type: 'symbol',
        source: 'agents',
        layout: {
          'text-field': ['get', 'agentCount'],
          'text-size': 12,
          'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
        },
        paint: {
          'text-color': '#fff',
        },
      });

      // Popup on click
      map.current.on('click', 'agent-bubbles', (e) => {
        if (!e.features?.length || !map.current) return;
        const props = e.features[0].properties!;
        const coords = (e.features[0].geometry as GeoJSON.Point).coordinates as [number, number];

        new mapboxgl.Popup({ closeButton: false, className: 'uams-popup' })
          .setLngLat(coords)
          .setHTML(`
            <div style="font-family: Plus Jakarta Sans, sans-serif; padding: 8px; min-width: 160px;">
              <p style="font-weight: 700; color: #0b1c30; margin-bottom: 6px;">${props.country}</p>
              <p style="font-size: 12px; color: #45464d;"><strong>${props.agentCount}</strong> ${t('dashboard.activeAgents')}</p>
              <p style="font-size: 12px; color: #45464d;">${t('dashboard.conversionRate')}: <strong>${props.conversionRate}%</strong></p>
              ${props.totalCommission ? `<p style="font-size: 12px; color: #2563eb;">${t('commissions.amount')}: <strong>$${props.totalCommission.toLocaleString()}</strong></p>` : ''}
            </div>
          `)
          .addTo(map.current);
      });

      map.current.on('mouseenter', 'agent-bubbles', () => {
        if (map.current) map.current.getCanvas().style.cursor = 'pointer';
      });
      map.current.on('mouseleave', 'agent-bubbles', () => {
        if (map.current) map.current.getCanvas().style.cursor = '';
      });
    });

    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [geoData, t]);

  return (
    <div ref={mapContainer} className="w-full h-full" style={{ minHeight: '340px' }}>
      {!mapboxgl.accessToken && (
        <div className="flex items-center justify-center h-full bg-surface-low rounded-b-card">
          <p className="text-label-md text-on-surface-variant">
            Add NEXT_PUBLIC_MAPBOX_TOKEN to .env.local to enable map
          </p>
        </div>
      )}
    </div>
  );
}
