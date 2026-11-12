import api from "./api";
import { syncSocketAuth } from "./socket";

export async function logout() {
  try {
    await api.post("/auth/logout");
  } catch (error) {
    if (error.response?.status !== 401) {
      throw error;
    }
  }

  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("selectedDeliveryAddressId");
  syncSocketAuth();
  window.dispatchEvent(new Event("auth-changed"));
  window.dispatchEvent(new Event("cart-changed"));
}
