import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FaCheck,
  FaEdit,
  FaMapMarkerAlt,
  FaPlus,
  FaStar,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { Truck } from "lucide-react";

import api from "../services/api";
import { confirmAction } from "../services/notifications";
import DeliveryAddressForm from "./DeliveryAddressForm";
import "../style/HeaderDeliveryAddress.css";

const SELECTED_ADDRESS_KEY = "selectedDeliveryAddressId";

export default function HeaderDeliveryAddress({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => localStorage.getItem(SELECTED_ADDRESS_KEY) || "",
  );
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [savingAddress, setSavingAddress] = useState(false);

  const fetchAddresses = async (preferredId = selectedAddressId) => {
    setLoading(true);
    try {
      const response = await api.get("/addresses");
      const savedAddresses = response.data.data || [];
      const verifiedAddresses = savedAddresses.filter((address) => address.isVietnamVerified !== false);
      const nextAddressId =
        (preferredId && verifiedAddresses.some((address) => address._id === preferredId) && preferredId) ||
        verifiedAddresses.find((address) => address.isDefault)?._id ||
        verifiedAddresses[0]?._id ||
        "";

      setAddresses(savedAddresses);
      setSelectedAddressId(nextAddressId);
      if (nextAddressId) {
        localStorage.setItem(SELECTED_ADDRESS_KEY, nextAddressId);
      } else {
        localStorage.removeItem(SELECTED_ADDRESS_KEY);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không tải được sổ địa chỉ");
    } finally {
      setLoading(false);
    }
  };

  const openPicker = () => {
    setIsOpen(true);
    if (localStorage.getItem("token")) {
      fetchAddresses(localStorage.getItem(SELECTED_ADDRESS_KEY) || "");
    }
  };

  const saveAddress = async (addressData) => {
    setSavingAddress(true);
    try {
      const response = editingAddress
        ? await api.patch(`/addresses/${editingAddress._id}`, addressData)
        : await api.post("/addresses", addressData);
      const savedAddress = response.data.data;
      await fetchAddresses(savedAddress._id);
      setFormOpen(false);
      setEditingAddress(null);
      toast.success(editingAddress ? "Đã cập nhật địa chỉ" : "Đã lưu địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu địa chỉ");
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async (address) => {
    if (!(await confirmAction({
      title: "Xóa địa chỉ?",
      message: `Bạn có chắc muốn xóa địa chỉ “${address.label}” không?`,
      confirmText: "Xóa địa chỉ",
    }))) return;
    try {
      await api.delete(`/addresses/${address._id}`);
      await fetchAddresses(selectedAddressId === address._id ? "" : selectedAddressId);
      toast.success("Đã xóa địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể xóa địa chỉ");
    }
  };

  const makeDefaultAddress = async (address) => {
    try {
      await api.patch(`/addresses/${address._id}/default`);
      await fetchAddresses(address._id);
      toast.success("Đã đặt địa chỉ mặc định");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể cập nhật địa chỉ mặc định");
    }
  };

  const confirmSelection = () => {
    if (!selectedAddressId) {
      toast.error("Vui lòng chọn hoặc thêm địa chỉ giao hàng");
      return;
    }
    localStorage.setItem(SELECTED_ADDRESS_KEY, selectedAddressId);
    window.dispatchEvent(new Event("delivery-address-changed"));
    setIsOpen(false);
  };

  return (
    <>
      <button type="button" className="delivery-btn" onClick={openPicker}>
        <Truck className="delivery-icon" aria-hidden="true" />
        <span className="delivery-text">
          <b>Giao hàng</b>
          <br />
          {/* <span>{(user && selectedAddress?.address) || "Bạn ở đâu?"}</span> */}
          <span>Bạn ở đâu ?</span>
        </span>
      </button>

      {isOpen && (
        <div
          className="header-address-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section className="header-address-dialog" role="dialog" aria-modal="true" aria-labelledby="header-address-title">
            <header className="header-address-heading">
              <span><FaMapMarkerAlt aria-hidden="true" /></span>
              <div>
                <h2 id="header-address-title">Địa chỉ giao hàng</h2>
                <p>Chọn địa chỉ đã lưu hoặc thêm địa chỉ mới.</p>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setIsOpen(false)}>
                <FaTimes />
              </button>
            </header>

            {!user || !localStorage.getItem("token") ? (
              <div className="header-address-login">
                <p>Đăng nhập để quản lý và chọn địa chỉ giao hàng.</p>
                <Link to="/login" onClick={() => setIsOpen(false)}>Đăng nhập</Link>
              </div>
            ) : (
              <>
                <div className="header-address-toolbar">
                  <span>Địa chỉ đã lưu</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddress(null);
                      setFormOpen(true);
                    }}
                  >
                    <FaPlus aria-hidden="true" /> Thêm địa chỉ
                  </button>
                </div>

                <div className="header-address-list">
                  {loading ? (
                    <p className="header-address-message">Đang tải sổ địa chỉ...</p>
                  ) : addresses.length === 0 ? (
                    <p className="header-address-message">Chưa có địa chỉ giao hàng. Hãy thêm địa chỉ để tiếp tục.</p>
                  ) : addresses.map((address) => (
                    <article
                      key={address._id}
                      className={`header-address-card${selectedAddressId === address._id ? " selected" : ""}${address.isVietnamVerified === false ? " invalid" : ""}`}
                    >
                      <label className="header-address-choice">
                        <input
                          type="radio"
                          name="headerDeliveryAddress"
                          checked={selectedAddressId === address._id}
                          disabled={address.isVietnamVerified === false}
                          onChange={() => {
                            setSelectedAddressId(address._id);
                            localStorage.setItem(SELECTED_ADDRESS_KEY, address._id);
                          }}
                        />
                        <span className="header-address-copy">
                          <span className="header-address-title">
                            <strong>{address.label}</strong>
                            {address.isDefault && <small><FaStar /> Mặc định</small>}
                          </span>
                          <span>{address.recipientName} · {address.phone}</span>
                          <span>{address.address}</span>
                          {address.details && <small>{address.details}</small>}
                          {address.isVietnamVerified === false && (
                            <small className="header-address-invalid">
                              {address.locationError || "Địa chỉ không hợp lệ tại Việt Nam"}
                            </small>
                          )}
                        </span>
                      </label>
                      <div className="header-address-actions">
                        {!address.isDefault && (
                          <button type="button" onClick={() => makeDefaultAddress(address)}>Đặt mặc định</button>
                        )}
                        <button
                          type="button"
                          aria-label={`Sửa địa chỉ ${address.label}`}
                          title="Sửa địa chỉ"
                          onClick={() => {
                            setEditingAddress(address);
                            setFormOpen(true);
                          }}
                        ><FaEdit /></button>
                        <button
                          type="button"
                          aria-label={`Xóa địa chỉ ${address.label}`}
                          title="Xóa địa chỉ"
                          onClick={() => deleteAddress(address)}
                        ><FaTrash /></button>
                      </div>
                    </article>
                  ))}
                </div>

                <footer className="header-address-footer">
                  <button type="button" onClick={() => setIsOpen(false)}>Đóng</button>
                  <button type="button" className="header-address-confirm" onClick={confirmSelection}>
                    <FaCheck aria-hidden="true" /> Xác nhận địa chỉ
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}

      {formOpen && (
        <DeliveryAddressForm
          initialAddress={editingAddress}
          saving={savingAddress}
          onCancel={() => {
            setFormOpen(false);
            setEditingAddress(null);
          }}
          onSave={saveAddress}
        />
      )}
    </>
  );
}
