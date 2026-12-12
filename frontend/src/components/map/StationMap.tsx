import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { useTheme } from '@/lib/theme';
import type { StationSummary } from '@/lib/types';
import { voltNodeSvg } from '@/components/volt/VoltNode';

const BG_CENTER: L.LatLngExpression = [42.7, 25.3];
// Default: OpenStreetMap standard tiles (no key, OSM tile usage policy). In dark mode they are dimmed with CSS
// (brightness/saturation only, never inverted). A provider with a native dark style can be set at build time with
// VITE_TILES_DARK / VITE_TILES_LIGHT (+ VITE_TILES_ATTRIBUTION); its host must then be added to the CSP img-src.
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const env = import.meta.env as Record<string, string | undefined>;
const TILES = { dark: env.VITE_TILES_DARK || OSM, light: env.VITE_TILES_LIGHT || OSM };
const CUSTOM_DARK = !!env.VITE_TILES_DARK;
const ATTRIBUTION = env.VITE_TILES_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function icon(s: StationSummary, selected: boolean) {
  const size = selected ? 40 : 32;
  return L.divIcon({
    className: 'vg-marker',
    html: voltNodeSvg(s.markerStatus, s.connectorsAvailable, s.connectorsTotal, selected),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function clusterIcon(c: L.MarkerCluster) {
  const n = c.getChildCount();
  const size = n < 10 ? 38 : n < 50 ? 46 : 54;
  return L.divIcon({ className: 'vg-cluster', html: `<span>${n}</span>`, iconSize: [size, size] });
}

/** Imperative cluster layer: react-leaflet has no official markercluster binding. */
function ClusterLayer({ stations, selectedId, onSelect }: { stations: StationSummary[]; selectedId: number | null; onSelect: (s: StationSummary) => void }) {
  const map = useMap();
  const group = useMemo(() => L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48, iconCreateFunction: clusterIcon, spiderfyOnMaxZoom: true }), []);
  useEffect(() => { map.addLayer(group); return () => { map.removeLayer(group); }; }, [map, group]);
  useEffect(() => {
    group.clearLayers();
    group.addLayers(stations.map((s) => {
      const m = L.marker([s.latitude, s.longitude], { icon: icon(s, s.id === selectedId), title: s.name, alt: s.name, keyboard: true, zIndexOffset: s.id === selectedId ? 1000 : 0 });
      m.on('click', () => onSelect(s));
      m.on('keypress', (e: L.LeafletKeyboardEvent) => { if (e.originalEvent.key === 'Enter') onSelect(s); });
      return m;
    }));
  }, [group, stations, selectedId, onSelect]);
  return null;
}

function FitTo({ target }: { target: { lat: number; lng: number; zoom?: number } | null }) {
  const map = useMap();
  useEffect(() => { if (target) map.flyTo([target.lat, target.lng], target.zoom ?? 13, { duration: 0.9, easeLinearity: 0.2 }); }, [map, target]);
  return null;
}

/** Keeps Leaflet sized correctly when side panels open/close. */
function AutoResize({ dep }: { dep: unknown }) {
  const map = useMap();
  useEffect(() => { const id = setTimeout(() => map.invalidateSize(), 220); return () => clearTimeout(id); }, [map, dep]);
  return null;
}

export function StationMap({ stations, selected, onSelect, focus, userPos, layoutKey }: {
  stations: StationSummary[];
  selected: StationSummary | null;
  onSelect: (s: StationSummary) => void;
  focus: { lat: number; lng: number; zoom?: number } | null;
  userPos: { lat: number; lng: number } | null;
  layoutKey?: unknown;
}) {
  const { theme } = useTheme();
  return (
    <MapContainer center={BG_CENTER} zoom={7} className="h-full w-full bg-background" scrollWheelZoom zoomControl={false}>
      <TileLayer key={theme} attribution={ATTRIBUTION} url={TILES[theme]} maxZoom={19} className={theme === 'dark' && !CUSTOM_DARK ? 'vg-tiles-dim' : undefined} />
      <ZoomControl position="bottomright" />
      <ClusterLayer stations={stations} selectedId={selected?.id ?? null} onSelect={onSelect} />
      <FitTo target={focus} />
      <AutoResize dep={layoutKey} />
      {userPos && <UserMarker pos={userPos} />}
    </MapContainer>
  );
}

function UserMarker({ pos }: { pos: { lat: number; lng: number } }) {
  const map = useMap();
  useEffect(() => {
    const c = L.marker([pos.lat, pos.lng], { icon: L.divIcon({ className: '', html: '<div class="vc-user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), keyboard: false, interactive: false }).addTo(map);
    return () => { c.remove(); };
  }, [map, pos]);
  return null;
}
