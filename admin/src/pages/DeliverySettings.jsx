import { useEffect, useState } from "react";
import { FaMapMarkedAlt, FaSave, FaTruck } from "react-icons/fa";
import api from "../services/api";
import RestaurantLocationMap from "../components/RestaurantLocationMap";
import "../style/deliverySettings.css";

const emptySettings = {
  restaurantAddress: "",
  latitude: "",
  longitude: "",
  baseFee: "0",
  feePerKm: "",
};

export default function DeliverySettings() {
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/delivery/settings")
      .then((response) => {
        if (response.data.data) {
          setSettings({
            ...response.data.data,
            latitude: String(response.data.data.latitude),
            longitude: String(response.data.data.longitude),
            baseFee: String(response.data.data.baseFee),
            feePerKm: String(response.data.data.feePerKm),
          });
        }
      })
      .catch(() => setError("Không tải được cấu hình giao hàng."))
      .finally(() => setLoading(false));
  }, []);

  const updateLocation = (location) => setSettings((current) => ({ ...current, ...location }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await api.put("/delivery/settings", {
        ...settings,
        latitude: Number(settings.latitude),
        longitude: Number(settings.longitude),
        baseFee: Number(settings.baseFee),
        feePerKm: Number(settings.feePerKm),
      });
      const saved = response.data.data;
      setSettings({
        ...saved,
        latitude: String(saved.latitude),
        longitude: String(saved.longitude),
        baseFee: String(saved.baseFee),
        feePerKm: String(saved.feePerKm),
      });
      setMessage("Đã lưu vị trí nhà hàng và biểu phí giao hàng.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Không thể lưu cấu hình giao hàng.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="delivery-settings-page"><p>Đang tải cấu hình...</p></main>;

  return (
    <main className="delivery-settings-page">
      <header className="delivery-settings-header">
        <span className="delivery-settings-heading-icon"><FaTruck /></span>
        <div>
          <h1>Vị trí & giao hàng</h1>
          <p>Thiết lập điểm xuất phát và cách tính phí giao hàng theo tuyến đường thực tế.</p>
        </div>
      </header>

      {message && <div className="delivery-settings-message" role="status">{message}</div>}
      {error && <div className="delivery-settings-error" role="alert">{error}</div>}

      <form className="delivery-settings-form" onSubmit={save}>
        <section className="delivery-settings-section">
          <h2><FaMapMarkedAlt /> Vị trí nhà hàng</h2>
          <RestaurantLocationMap value={settings} onChange={updateLocation} />
        </section>

        <section className="delivery-settings-section">
          <h2><FaTruck /> Biểu phí giao hàng</h2>
          <div className="delivery-fee-fields">
            <label>
              Phí cơ bản (đ)
              <input type="number" min="0" step="1000" value={settings.baseFee} onChange={(event) => setSettings((current) => ({ ...current, baseFee: event.target.value }))} required />
            </label>
            <label>
              Phí mỗi km đường bộ (đ)
              <input type="number" min="1" step="1" inputMode="numeric" value={settings.feePerKm} onChange={(event) => setSettings((current) => ({ ...current, feePerKm: event.target.value }))} required />
            </label>
          </div>
          <p className="delivery-fee-formula">Phí = phí cơ bản + phí mỗi km × số km làm tròn lên theo tuyến đường lái xe.</p>
        </section>

        <footer className="delivery-settings-footer">
          <p>Checkout sẽ bị chặn cho đến khi có vị trí nhà hàng và phí mỗi km hợp lệ.</p>
          <button type="submit" disabled={saving}>
            <FaSave /> {saving ? "Đang lưu..." : "Lưu cấu hình"}
          </button>
        </footer>
      </form>
    </main>
  );
}
