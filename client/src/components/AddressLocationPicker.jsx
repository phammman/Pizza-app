import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import markerIconUrl from "leaflet/dist/images/marker-icon.png";
import markerIconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import markerShadowUrl from "leaflet/dist/images/marker-shadow.png";
import { FaCrosshairs, FaMapMarkerAlt, FaSearch } from "react-icons/fa";
import api from "../services/api";
import "leaflet/dist/leaflet.css";
// import "./AddressLocationPicker.css";
import "../style/AddressLocationPicker.css";

const HANOI_CENTER = [21.0285, 105.8542];
const hasCoordinates = (value) =>
  value?.latitude !== null && value?.latitude !== undefined &&
  value?.longitude !== null && value?.longitude !== undefined &&
  value.latitude !== "" && value.longitude !== "" &&
  Number.isFinite(Number(value.latitude)) && Number(value.latitude) >= -90 && Number(value.latitude) <= 90 &&
  Number.isFinite(Number(value.longitude)) && Number(value.longitude) >= -180 && Number(value.longitude) <= 180;

const markerIcon = new L.Icon({
  iconUrl: markerIconUrl,
  iconRetinaUrl: markerIconRetinaUrl,
  shadowUrl: markerShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function formatVietnameseAddress(properties = {}) {
  return properties.formattedAddress || "";
}

function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(position, Math.max(map.getZoom(), 15), { duration: 0.45 });
  }, [map, position[0], position[1]]);
  return null;
}

function MapClickHandler({ onPick }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function AddressLocationPicker({ value, onChange }) {
  const initialPosition = hasCoordinates(value)
    ? [Number(value.latitude), Number(value.longitude)]
    : HANOI_CENTER;
  const [position, setPosition] = useState(initialPosition);
  const [searchText, setSearchText] = useState(value?.address || "");
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (hasCoordinates(value)) return undefined;

    let cancelled = false;
    api.get("/delivery/settings")
      .then((response) => {
        if (cancelled) return;

        const settings = response.data?.data;
        const storeLocation = {
          latitude: settings?.latitude,
          longitude: settings?.longitude,
        };

        if (response.data?.configured && hasCoordinates(storeLocation)) {
          setPosition([Number(storeLocation.latitude), Number(storeLocation.longitude)]);
        } else {
          setPosition(HANOI_CENTER);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Không thể tải vị trí cửa hàng:", error);
          setPosition(HANOI_CENTER);
          setSearchError("Không tải được vị trí cửa hàng; bản đồ đang mở tại Hà Nội.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (value?.address !== undefined && value.address !== searchText) setSearchText(value.address);
    if (hasCoordinates(value)) {
      setPosition([Number(value.latitude), Number(value.longitude)]);
    }
  }, [value?.address, value?.latitude, value?.longitude]);

  useEffect(() => {
    const query = searchText.trim();
    if (query.length < 3 || (value?.address === query && hasCoordinates(value))) {
      setSuggestions([]);
      setSearchError("");
      return undefined;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const response = await api.get("/delivery/geocode", {
          params: { q: query, lat: position[0], lon: position[1] },
          signal: controller.signal,
        });
        setSuggestions(response.data.features || []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setSearchError(error.response?.data?.message || "Không tải được gợi ý. Bạn có thể ghim vị trí trực tiếp trên bản đồ.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchText, position, value?.address, value?.latitude]);

  const reverseGeocode = async (latitude, longitude) => {
    const response = await api.get("/delivery/reverse", { params: { lat: latitude, lon: longitude } });
    const address = formatVietnameseAddress(response.data.features?.[0]?.properties);
    if (!address) throw new Error("Không tìm thấy địa chỉ hợp lệ tại Việt Nam.");
    return address;
  };

  const choosePosition = async (latitude, longitude, address) => {
    const previousPosition = position;
    try {
      const resolvedAddress = address || await reverseGeocode(latitude, longitude);
      if (!resolvedAddress) throw new Error("Không tìm thấy địa chỉ hợp lệ tại Việt Nam.");
      setPosition([latitude, longitude]);
      setSearchText(resolvedAddress);
      setSuggestions([]);
      setSearchError("");
      onChange({ address: resolvedAddress, latitude, longitude });
    } catch (error) {
      setPosition([...previousPosition]);
      setSearchError(error.response?.data?.message || error.message || "Chỉ được chọn địa chỉ tại Việt Nam.");
    }
  };

  const chooseSuggestion = (feature) => {
    const [longitude, latitude] = feature.geometry.coordinates;
    choosePosition(latitude, longitude, formatVietnameseAddress(feature.properties));
  };

  const handleSearchChange = (event) => {
    const address = event.target.value;
    setSearchText(address);
    setSearchError("");
    onChange({ address, latitude: null, longitude: null });
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setSearchError("Trình duyệt không hỗ trợ định vị.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        choosePosition(coords.latitude, coords.longitude);
      },
      () => {
        setLocating(false);
        setSearchError("Không lấy được vị trí hiện tại. Hãy ghim trực tiếp trên bản đồ.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const hasPosition = hasCoordinates(value);

  return (
    <div className="address-location-picker">
      <label className="address-search-label" htmlFor="address-map-search">Tìm địa chỉ</label>
      <div className="address-search-wrap">
        <FaSearch aria-hidden="true" />
        <input
          id="address-map-search"
          value={searchText}
          onChange={handleSearchChange}
          placeholder="Nhập đường, phường, quận hoặc địa điểm..."
          autoComplete="off"
        />
        {searching && <span className="address-search-loading">Đang tìm</span>}
        {suggestions.length > 0 && (
          <ul className="address-suggestions" role="listbox">
            {suggestions.map((feature, index) => (
              <li key={`${feature.geometry.coordinates.join(",")}-${index}`}>
                <button type="button" role="option" onClick={() => chooseSuggestion(feature)}>
                  <FaMapMarkerAlt aria-hidden="true" />
                  <span>{formatVietnameseAddress(feature.properties)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="address-map-toolbar">
        <span>Kéo ghim hoặc bấm bản đồ để chọn vị trí chính xác</span>
        <button type="button" onClick={locateMe} disabled={locating}>
          <FaCrosshairs aria-hidden="true" /> {locating ? "Đang định vị" : "Vị trí của tôi"}
        </button>
      </div>
      <MapContainer center={position} zoom={hasPosition ? 15 : 12} scrollWheelZoom className="address-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap position={position} />
        <MapClickHandler onPick={(latitude, longitude) => choosePosition(latitude, longitude)} />
        {hasPosition && (
          <Marker
            position={position}
            icon={markerIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const point = event.target.getLatLng();
                choosePosition(point.lat, point.lng);
              },
            }}
          />
        )}
      </MapContainer>
      {searchError && <p className="address-map-error" role="status">{searchError}</p>}
      {hasPosition && (
        <p className="address-map-coordinates">
          Tọa độ: {Number(value.latitude).toFixed(6)}, {Number(value.longitude).toFixed(6)}
        </p>
      )}
    </div>
  );
}
