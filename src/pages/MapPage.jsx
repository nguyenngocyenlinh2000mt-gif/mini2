import { useState } from "react";
import { Link } from "react-router-dom";
import MapView from "../components/MapView";

export default function MapPage({ selectedLocation, onChooseLocation }) {
  const [point, setPoint] = useState(selectedLocation || null);

  function choose(location) {
    setPoint(location);
    onChooseLocation(location);
  }

  const details = point?.addressDetails || null;
  const rows = point
    ? [
        details?.landmark && ["Địa điểm", details.landmark],
        details?.street && ["Đường / Số nhà", details.street],
        details?.ward && ["Phường / Xã", details.ward],
        details?.district && ["Quận / Huyện", details.district],
        details?.city && ["Tỉnh / TP", details.city],
        ["Tọa độ", `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`],
      ].filter(Boolean)
    : [];

  return (
    <section className="card map-panel" aria-label="Bản đồ cộng đồng">
      <h2>Bản đồ cộng đồng</h2>
      <MapView initialLocation={selectedLocation} onLocationChange={choose} />

      {point ? (
        <div className="map-detail-card">
          {point.previewUrl && (
            <div className="map-preview-wrap">
              <img
                className="map-preview-img"
                src={point.previewUrl}
                alt={point.placeName || "Ảnh vị trí bản đồ"}
              />
              <span className="map-preview-badge">🛰️ Ảnh vị trí đã chọn</span>
            </div>
          )}

          <div className="map-address-full">
            <strong>📍 Địa chỉ cụ thể</strong>
            <p>{point.placeName || "Đang lấy địa chỉ cụ thể..."}</p>
          </div>

          <div className="map-address-grid">
            {rows.map(([label, value]) => (
              <div key={label} className="map-address-item">
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <div className="map-detail-actions">
            <Link to="/create" className="btn-primary btn-sm router-btn-link">
              Sử dụng vị trí này cho bài đăng
            </Link>
            <a
              href={`https://www.google.com/maps?q=${point.lat},${point.lng}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary btn-sm router-btn-link"
            >
              Mở Google Maps
            </a>
          </div>
        </div>
      ) : (
        <p>Nhấn bản đồ hoặc tìm địa điểm để chọn vị trí.</p>
      )}
    </section>
  );
}
