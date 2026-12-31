import { useCallback, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder';
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const HCM = [106.7009, 10.7769]; // [longitude, latitude]
const DEFAULT_ZOOM = 15;

function isValidMapboxToken(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('pk.')) return false;
  if (trimmed.includes('DAN_TOKEN')) return false;
  return trimmed.length > 30;
}

function buildStaticPreviewUrl(lng, lat, styleMode, token) {
  if (!isValidMapboxToken(token)) return '';
  const styleId = styleMode === 'satellite' ? 'satellite-streets-v12' : 'streets-v12';
  return `https://api.mapbox.com/styles/v1/mapbox/${styleId}/static/pin-l+e11d48(${lng},${lat})/${lng},${lat},16,0/640x280@2x?access_token=${encodeURIComponent(token)}`;
}

function getMapboxStyleUrl(styleMode) {
  return styleMode === 'satellite'
    ? 'mapbox://styles/mapbox/satellite-streets-v12'
    : 'mapbox://styles/mapbox/streets-v12';
}

function createRedPinIcon() {
  return L.divIcon({
    className: 'osm-pin-marker',
    html: `<svg viewBox="0 0 24 36" width="28" height="40" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 8.5 12 24 12 24s12-15.5 12-24C24 5.37 18.63 0 12 0z" fill="#e11d48" stroke="#ffffff" stroke-width="2"/>
      <circle cx="12" cy="12" r="4.5" fill="#ffffff"/>
    </svg>`,
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -34],
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAddressDetails(addr) {
  if (!addr || typeof addr !== 'object') return null;
  const landmark =
    addr.amenity ||
    addr.office ||
    addr.building ||
    addr.tourism ||
    addr.shop ||
    addr.leisure ||
    addr.university ||
    addr.school ||
    addr.hospital ||
    '';
  const street = [addr.house_number, addr.road].filter(Boolean).join(' ');
  const ward = addr.suburb || addr.quarter || addr.neighbourhood || addr.village || '';
  const district = addr.city_district || addr.county || addr.town || addr.district || '';
  const city = addr.city || addr.state || addr.province || '';
  const country = addr.country || '';
  const postcode = addr.postcode || '';

  const details = {};
  if (landmark) details.landmark = landmark;
  if (street) details.street = street;
  if (ward) details.ward = ward;
  if (district) details.district = district;
  if (city) details.city = city;
  if (country) details.country = country;
  if (postcode) details.postcode = postcode;

  return Object.keys(details).length > 0 ? details : null;
}

async function reverseGeocode(lng, lat, mapboxToken) {
  // Ưu tiên Nominatim để lấy địa chỉ tiếng Việt đầy đủ (số nhà, đường, phường, quận, tỉnh/TP)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=vi&zoom=18&lat=${lat}&lon=${lng}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data?.display_name) {
        return {
          placeName: data.display_name,
          addressDetails: buildAddressDetails(data.address),
        };
      }
    }
  } catch {
    // Fallback to Mapbox Geocoding below
  }

  if (isValidMapboxToken(mapboxToken)) {
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?language=vi&limit=1&access_token=${encodeURIComponent(mapboxToken)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const name = data?.features?.[0]?.place_name;
        if (name) {
          return {
            placeName: name,
            addressDetails: null,
          };
        }
      }
    } catch {
      // Ignore reverse geocoding network errors
    }
  }

  return {
    placeName: '',
    addressDetails: null,
  };
}

function buildPopupHtml(placeName, lat, lng) {
  const safeTitle = escapeHtml(placeName || 'Vị trí đã chọn');
  return `<div class="map-pin-popup"><strong>${safeTitle}</strong><span>${lat.toFixed(6)}, ${lng.toFixed(6)}</span></div>`;
}

function MapView({ initialLocation = null, onLocationChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const popupRef = useRef(null);
  const leafletLayersRef = useRef(null);
  const callbackRef = useRef(onLocationChange);
  const geocodeSeqRef = useRef(0);
  const initialLocationRef = useRef(initialLocation);
  const lastCoordsRef = useRef(
    initialLocation
      ? { lng: initialLocation.lng, lat: initialLocation.lat, placeName: initialLocation.placeName || '', addressDetails: initialLocation.addressDetails || null }
      : { lng: HCM[0], lat: HCM[1], placeName: '', addressDetails: null }
  );

  const token = import.meta.env.VITE_MAPBOX_TOKEN;
  const hasRealMapboxToken = isValidMapboxToken(token);

  const [useFallback, setUseFallback] = useState(!hasRealMapboxToken);
  const [mapStyle, setMapStyle] = useState('satellite');
  const mapStyleRef = useRef(mapStyle);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    callbackRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    mapStyleRef.current = mapStyle;
  }, [mapStyle]);

  const updatePopupContent = useCallback((placeName, lat, lng) => {
    const html = buildPopupHtml(placeName, lat, lng);
    if (popupRef.current && typeof popupRef.current.setHTML === 'function') {
      popupRef.current.setHTML(html);
      if (markerRef.current && typeof markerRef.current.getPopup === 'function') {
        const popup = markerRef.current.getPopup();
        if (popup && !popup.isOpen() && mapRef.current) {
          popup.addTo(mapRef.current);
        }
      }
    } else if (markerRef.current && typeof markerRef.current.bindPopup === 'function') {
      markerRef.current.bindPopup(html, { closeButton: false }).openPopup();
    }
  }, []);

  const emitAndResolvePoint = useCallback(
    async (lng, lat, knownPlaceName = '', knownAddressDetails = null, styleOverride = null) => {
      const activeStyle = styleOverride || mapStyleRef.current;
      const previewUrl = buildStaticPreviewUrl(lng, lat, activeStyle, token);
      const reqId = ++geocodeSeqRef.current;

      lastCoordsRef.current = {
        lng,
        lat,
        placeName: knownPlaceName,
        addressDetails: knownAddressDetails,
      };

      if (knownPlaceName) {
        updatePopupContent(knownPlaceName, lat, lng);
        callbackRef.current?.({
          lng,
          lat,
          placeName: knownPlaceName,
          addressDetails: knownAddressDetails,
          previewUrl,
        });
        if (knownAddressDetails) return;
      } else {
        updatePopupContent('Đang lấy địa chỉ cụ thể...', lat, lng);
        callbackRef.current?.({
          lng,
          lat,
          placeName: 'Đang lấy địa chỉ cụ thể...',
          addressDetails: null,
          previewUrl,
        });
      }

      const resolved = await reverseGeocode(lng, lat, token);
      if (geocodeSeqRef.current === reqId) {
        const finalName = resolved.placeName || knownPlaceName || '';
        const finalDetails = resolved.addressDetails || knownAddressDetails || null;
        lastCoordsRef.current = {
          lng,
          lat,
          placeName: finalName,
          addressDetails: finalDetails,
        };
        updatePopupContent(finalName, lat, lng);
        callbackRef.current?.({
          lng,
          lat,
          placeName: finalName,
          addressDetails: finalDetails,
          previewUrl: buildStaticPreviewUrl(lng, lat, mapStyleRef.current, token),
        });
      }
    },
    [token, updatePopupContent]
  );

  // Chế độ 1: Mapbox GL JS + MapboxGeocoder khi có VITE_MAPBOX_TOKEN hợp lệ
  useEffect(() => {
    if (useFallback || !hasRealMapboxToken || !containerRef.current) return;

    const start = initialLocationRef.current
      ? [initialLocationRef.current.lng, initialLocationRef.current.lat]
      : HCM;

    let map;
    let loaded = false;
    try {
      map = new mapboxgl.Map({
        accessToken: token,
        container: containerRef.current,
        style: getMapboxStyleUrl(mapStyleRef.current),
        center: start,
        zoom: DEFAULT_ZOOM,
      });
    } catch {
      setTimeout(() => setUseFallback(true), 0);
      return;
    }

    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');

    const popup = new mapboxgl.Popup({
      offset: 34,
      closeButton: false,
      closeOnClick: false,
      maxWidth: '280px',
    }).setHTML(
      buildPopupHtml(
        initialLocationRef.current?.placeName || 'Đang lấy địa chỉ cụ thể...',
        start[1],
        start[0]
      )
    );
    popupRef.current = popup;

    const marker = new mapboxgl.Marker({ color: '#e11d48' })
      .setLngLat(start)
      .setPopup(popup)
      .addTo(map);
    markerRef.current = marker;
    popup.addTo(map);

    const geocoder = new MapboxGeocoder({
      accessToken: token,
      mapboxgl,
      marker: false,
      language: 'vi',
      placeholder: 'Tìm địa chỉ, tên đường, địa điểm...',
    });
    map.addControl(geocoder, 'top-left');
    geocoder.on('result', (event) => {
      const [lng, lat] = event.result.center;
      marker.setLngLat([lng, lat]);
      map.flyTo({ center: [lng, lat], zoom: 16 });
      emitAndResolvePoint(lng, lat, event.result.place_name || '', null);
    });

    function selectPoint(event) {
      const { lng, lat } = event.lngLat;
      marker.setLngLat([lng, lat]);
      emitAndResolvePoint(lng, lat);
    }
    map.on('click', selectPoint);

    function handleLoad() {
      loaded = true;
      map.resize();
    }
    map.on('load', handleLoad);

    function handleMapError(event) {
      const status = event?.error?.status;
      if (status === 401 || status === 403 || !loaded) {
        setUseFallback(true);
      }
    }
    map.on('error', handleMapError);

    const fallbackTimer = setTimeout(() => {
      if (!loaded) {
        setUseFallback(true);
      }
    }, 7000);

    const resizeTimer = setTimeout(() => {
      map.resize();
    }, 150);

    // Tự động lấy địa chỉ cụ thể & ảnh preview khi mở bản đồ
    const initLoc = initialLocationRef.current;
    if (initLoc?.placeName && initLoc?.addressDetails) {
      const previewUrl =
        initLoc.previewUrl ||
        buildStaticPreviewUrl(initLoc.lng, initLoc.lat, mapStyleRef.current, token);
      updatePopupContent(initLoc.placeName, initLoc.lat, initLoc.lng);
      callbackRef.current?.({ ...initLoc, previewUrl });
    } else {
      emitAndResolvePoint(start[0], start[1], initLoc?.placeName || '', initLoc?.addressDetails || null);
    }

    return () => {
      clearTimeout(fallbackTimer);
      clearTimeout(resizeTimer);
      map.off('click', selectPoint);
      map.off('load', handleLoad);
      map.off('error', handleMapError);
      popup.remove();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      popupRef.current = null;
    };
  }, [token, hasRealMapboxToken, useFallback, emitAndResolvePoint, updatePopupContent]);

  // Chế độ 2: Leaflet fallback (Esri World Imagery vệ tinh + nhãn hoặc OpenStreetMap đường phố)
  useEffect(() => {
    if (!useFallback || !containerRef.current) return;

    const startLng = lastCoordsRef.current.lng ?? HCM[0];
    const startLat = lastCoordsRef.current.lat ?? HCM[1];

    const map = L.map(containerRef.current, {
      center: [startLat, startLng],
      zoom: DEFAULT_ZOOM,
    });
    mapRef.current = map;

    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19,
      }
    );
    const labelsLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; CARTO',
        maxZoom: 19,
      }
    );
    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    leafletLayersRef.current = { satelliteLayer, labelsLayer, streetLayer };
    if (mapStyleRef.current === 'satellite') {
      satelliteLayer.addTo(map);
      labelsLayer.addTo(map);
    } else {
      streetLayer.addTo(map);
    }

    const marker = L.marker([startLat, startLng], { icon: createRedPinIcon() })
      .addTo(map)
      .bindPopup(
        buildPopupHtml(
          lastCoordsRef.current.placeName || 'Đang lấy địa chỉ cụ thể...',
          startLat,
          startLng
        ),
        { closeButton: false }
      )
      .openPopup();
    markerRef.current = marker;
    popupRef.current = null;

    function selectPoint(event) {
      const { lat, lng } = event.latlng;
      marker.setLatLng([lat, lng]);
      emitAndResolvePoint(lng, lat);
    }
    map.on('click', selectPoint);

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    emitAndResolvePoint(
      startLng,
      startLat,
      lastCoordsRef.current.placeName || '',
      lastCoordsRef.current.addressDetails || null
    );

    return () => {
      clearTimeout(resizeTimer);
      map.off('click', selectPoint);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      leafletLayersRef.current = null;
    };
  }, [useFallback, emitAndResolvePoint]);

  // Chuyển đổi qua lại giữa lớp bản đồ Vệ tinh (ảnh thực tế) và Đường phố
  function handleChangeStyle(nextStyle) {
    if (nextStyle === mapStyle) return;
    setMapStyle(nextStyle);
    mapStyleRef.current = nextStyle;

    if (!useFallback && mapRef.current && typeof mapRef.current.setStyle === 'function') {
      mapRef.current.setStyle(getMapboxStyleUrl(nextStyle));
    } else if (useFallback && mapRef.current && leafletLayersRef.current) {
      const { satelliteLayer, labelsLayer, streetLayer } = leafletLayersRef.current;
      if (nextStyle === 'satellite') {
        if (mapRef.current.hasLayer(streetLayer)) mapRef.current.removeLayer(streetLayer);
        satelliteLayer.addTo(mapRef.current);
        labelsLayer.addTo(mapRef.current);
      } else {
        if (mapRef.current.hasLayer(satelliteLayer)) mapRef.current.removeLayer(satelliteLayer);
        if (mapRef.current.hasLayer(labelsLayer)) mapRef.current.removeLayer(labelsLayer);
        streetLayer.addTo(mapRef.current);
      }
    }

    const { lng, lat, placeName, addressDetails } = lastCoordsRef.current;
    if (lng != null && lat != null && placeName) {
      callbackRef.current?.({
        lng,
        lat,
        placeName,
        addressDetails,
        previewUrl: buildStaticPreviewUrl(lng, lat, nextStyle, token),
      });
    }
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      setGeoError('Trình duyệt không hỗ trợ định vị vị trí.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { longitude: lng, latitude: lat } = pos.coords;
        if (mapRef.current && markerRef.current) {
          if (!useFallback && typeof markerRef.current.setLngLat === 'function') {
            markerRef.current.setLngLat([lng, lat]);
            mapRef.current.flyTo({ center: [lng, lat], zoom: 16 });
          } else if (typeof markerRef.current.setLatLng === 'function') {
            markerRef.current.setLatLng([lat, lng]);
            mapRef.current.setView([lat, lng], 16);
          }
        }
        emitAndResolvePoint(lng, lat);
      },
      () => {
        setLocating(false);
        setGeoError('Không lấy được vị trí hiện tại. Hãy cấp quyền định vị hoặc nhấn trực tiếp lên bản đồ.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleOsmSearch() {
    const q = searchText.trim();
    if (!q) return;
    try {
      setSearching(true);
      setSearchError('');
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&accept-language=vi&q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Không tìm được địa điểm');
      const data = await res.json();
      setSearchResults(data);
      if (data.length === 0) {
        setSearchError('Không tìm thấy địa điểm phù hợp.');
      }
    } catch {
      setSearchError('Lỗi tìm kiếm địa điểm. Bạn có thể nhấn trực tiếp lên bản đồ.');
    } finally {
      setSearching(false);
    }
  }

  function handleSelectResult(item) {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    if (mapRef.current && markerRef.current) {
      if (typeof markerRef.current.setLatLng === 'function') {
        markerRef.current.setLatLng([lat, lng]);
        mapRef.current.setView([lat, lng], 16);
      }
    }
    emitAndResolvePoint(
      lng,
      lat,
      item.display_name || '',
      buildAddressDetails(item.address)
    );
    setSearchResults([]);
  }

  return (
    <div className="map-wrapper">
      <div className="map-controls-bar">
        <div className="map-style-toggle" role="group" aria-label="Chế độ hiển thị bản đồ">
          <button
            type="button"
            className={`map-style-btn ${mapStyle === 'satellite' ? 'active' : ''}`}
            onClick={() => handleChangeStyle('satellite')}
          >
            🛰️ Vệ tinh (ảnh thực tế)
          </button>
          <button
            type="button"
            className={`map-style-btn ${mapStyle === 'streets' ? 'active' : ''}`}
            onClick={() => handleChangeStyle('streets')}
          >
            🗺️ Đường phố
          </button>
        </div>

        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={handleLocateMe}
          disabled={locating}
        >
          {locating ? 'Đang định vị...' : '📍 Vị trí của tôi'}
        </button>
      </div>

      {geoError && <p className="map-geo-error" role="alert">{geoError}</p>}

      {useFallback && (
        <>
          <p className="map-token-notice" role="status">
            Đang dùng bản đồ dự phòng (Esri Satellite / OpenStreetMap) để luôn hiển thị rõ ảnh bản đồ và địa chỉ chi tiết.
          </p>
          <div className="map-search-bar">
            <input
              type="text"
              className="text-input map-search-input"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleOsmSearch();
                }
              }}
              placeholder="Tìm địa chỉ... (VD: Chợ Bến Thành, TP.HCM)"
            />
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={handleOsmSearch}
              disabled={searching || !searchText.trim()}
            >
              {searching ? 'Đang tìm...' : 'Tìm'}
            </button>
          </div>
          {searchError && <p className="map-search-error">{searchError}</p>}
          {searchResults.length > 0 && (
            <ul className="map-search-results">
              {searchResults.map((item) => (
                <li key={item.place_id}>
                  <button
                    type="button"
                    className="map-search-result-btn"
                    onClick={() => handleSelectResult(item)}
                  >
                    📍 {item.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div
        ref={containerRef}
        className="map-container"
        aria-label="Bản đồ chọn vị trí"
      />
    </div>
  );
}

export default MapView;
