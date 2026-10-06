import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import markerIconUrl from "leaflet/dist/images/marker-icon.png";
import markerIconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import markerShadowUrl from "leaflet/dist/images/marker-shadow.png";
import { FaCrosshairs, FaMapMarkerAlt, FaSearch } from "react-icons/fa";
import api from "../services/api";

const DEFAULT_CENTER = [10.7769, 106.7009];
const markerIcon = new L.Icon({
  iconUrl: markerIconUrl,
  iconRetinaUrl: markerIconRetinaUrl,
  shadowUrl: markerShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
const hasCoordinates = (value) =>
  value?.latitude !== "" && value?.latitude !== null && value?.latitude !== undefined &&
  value?.longitude !== "" && value?.longitude !== null && value?.longitude !== undefined &&
  Number.isFinite(Number(value.latitude)) && Number.isFinite(Number(value.longitude));

function formatVietnameseAddress(properties = {}) {
  return properties.formattedAddress || "";
}

function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(position, Math.max(map.getZoom(), 15), { duration: 0.45 });
  }, [map, position[0], position[1]]);
  return null;
}

function ClickHandler({ onPick }) {
  useMapEvents({ click: ({ latlng }) => onPick(latlng.lat, latlng.lng) });
  return null;
}

export default function RestaurantLocationMap({ value, onChange }) {
  const valid = hasCoordinates(value);
  const [position, setPosition] = useState(valid ? [Number(value.latitude), Number(value.longitude)] : DEFAULT_CENTER);
  const [query, setQuery] = useState(value.restaurantAddress || "");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (value.restaurantAddress !== query) setQuery(value.restaurantAddress || "");
    if (hasCoordinates(value)) setPosition([Number(value.latitude), Number(value.longitude)]);
  }, [value.restaurantAddress, value.latitude, value.longitude]);

  useEffect(() => {
    if (query.trim().length < 3 || (query === value.restaurantAddress && hasCoordinates(value))) {
      setResults([]);
      return undefined;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await api.get("/delivery/geocode", {
          params: { q: query.trim(), lat: position[0], lon: position[1] },
          signal: controller.signal,
        });
        setResults(response.data.features || []);
        setError("");
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError.response?.data?.message || "Không tải được gợi ý địa chỉ.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [query, position, value.restaurantAddress, value.latitude, value.longitude]);

  const choose = (latitude, longitude, address) => {
    const nextPosition = [latitude, longitude];
    setPosition(nextPosition);
    setQuery(address);
    setResults([]);
    onChange({ ...value, restaurantAddress: address, latitude, longitude });
  };

  const reverseGeocode = async (latitude, longitude) => {
    const response = await api.get("/delivery/reverse", { params: { lat: latitude, lon: longitude } });
    const address = formatVietnameseAddress(response.data.features?.[0]?.properties);
    if (!address) throw new Error("Không tìm thấy địa chỉ hợp lệ tại Việt Nam.");
    return address;
  };

  const pick = async (latitude, longitude) => {
    const previousPosition = position;
    try {
      const address = await reverseGeocode(latitude, longitude);
      choose(latitude, longitude, address);
      setError("");
    } catch (requestError) {
      setPosition([...previousPosition]);
      setError(requestError.response?.data?.message || requestError.message || "Chỉ được chọn vị trí nhà hàng tại Việt Nam.");
    }
  };

  const chooseResult = (feature) => {
    const [longitude, latitude] = feature.geometry.coordinates;
    choose(latitude, longitude, formatVietnameseAddress(feature.properties));
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("Trình duyệt không hỗ trợ định vị.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => pick(coords.latitude, coords.longitude),
      () => setError("Không lấy được vị trí hiện tại."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="restaurant-location-picker">
      <label htmlFor="restaurant-location-search">Địa chỉ nhà hàng</label>
      <div className="restaurant-location-search">
        <FaSearch aria-hidden="true" />
        <input
          id="restaurant-location-search"
          value={query}
          onChange={(event) => {
            const restaurantAddress = event.target.value;
            setQuery(restaurantAddress);
            onChange({ ...value, restaurantAddress, latitude: "", longitude: "" });
          }}
          placeholder="Tìm địa chỉ nhà hàng..."
          autoComplete="off"
        />
        {searching && <small>Đang tìm</small>}
        {results.length > 0 && (
          <ul>
            {results.map((feature, index) => (
              <li key={`${feature.geometry.coordinates.join(",")}-${index}`}>
                <button type="button" onClick={() => chooseResult(feature)}>
                  <FaMapMarkerAlt /> <span>{formatVietnameseAddress(feature.properties)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="restaurant-map-help">
        <span>Chọn điểm trên bản đồ hoặc kéo ghim đến đúng vị trí.</span>
        <button type="button" onClick={locate}><FaCrosshairs /> Vị trí hiện tại</button>
      </div>
      <MapContainer center={position} zoom={valid ? 15 : 12} scrollWheelZoom className="restaurant-location-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter position={position} />
        <ClickHandler onPick={pick} />
        {valid && (
          <Marker
            position={position}
            icon={markerIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const point = event.target.getLatLng();
                pick(point.lat, point.lng);
              },
            }}
          />
        )}
      </MapContainer>
      {error && <p className="restaurant-map-error" role="status">{error}</p>}
      {valid && <p className="restaurant-map-coordinates">{Number(value.latitude).toFixed(6)}, {Number(value.longitude).toFixed(6)}</p>}
    </div>
  );
}
