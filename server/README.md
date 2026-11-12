# Momo integration

Environment variables (add to your `.env` in `server/`):

- `MOMO_PARTNER_CODE` - partner code from Momo
- `MOMO_ACCESS_KEY` - access key
- `MOMO_SECRET_KEY` - secret key
- `MOMO_ENDPOINT` - (optional) Momo API endpoint, default is sandbox `https://test-payment.momo.vn/v2/gateway/api/create`
- `MOMO_RETURN_URL` - redirect URL after user pays (frontend URL)
- `MOMO_NOTIFY_URL` - IPN notify URL (publicly reachable)

Server endpoints

- POST `/orders/checkout` - existing checkout route. If `paymentMethod` is `momo`, response `data.momo` will contain Momo API response (including `payUrl`). Frontend should redirect user to `payUrl`.
- POST `/orders/momo/ipn` - IPN (notify) endpoint used by Momo. It verifies signature and updates order status to `confirmed` when payment succeeds.

Frontend

In `client/src/pages/Checkout.jsx` a new option `momo` was added. When backend returns `data.momo.payUrl`, the frontend redirects the browser to that URL.

Notes

- Ensure `MOMO_NOTIFY_URL` is reachable from Momo (use ngrok for local testing).
- You can customize how order status is updated on IPN in `server/src/routes/orderRoute.js`.

# Delivery addresses and distance pricing

- Customers manage saved delivery addresses through `/api/addresses`. Each address stores its map coordinates, recipient, phone, address label, and delivery details.
- Admins configure the restaurant pin and the base/per-kilometer fee at `/delivery-settings` in the admin app. Checkout is intentionally blocked until this configuration exists.
- `POST /api/delivery/quote` and `POST /api/orders/checkout` use OSRM driving routes. The server computes the distance, rounds billable distance up to the next kilometer, then applies `baseFee + billableKm * feePerKm`. Checkout never trusts a client-supplied fee.
- Set `OSRM_BASE_URL` to an owned or contracted OSRM-compatible routing service for production. The default public OSRM router and Photon autocomplete/reverse-geocoding endpoint are community services with shared capacity and usage limits; use a suitable hosted provider or self-host these services for production traffic. OpenStreetMap tile usage policy also applies.
- New orders keep an immutable address/coordinate, road-distance, delivery-fee, item-subtotal, and total snapshot. Later restaurant pricing changes do not alter existing orders.

# Real-time updates

The API server uses Socket.IO on the same HTTP port. Set `VITE_API_URL` in either frontend to the server origin (for example, `http://localhost:5000`) when the API is hosted somewhere other than the default. Do not append `/api`.

Authenticated sockets send the existing JWT in the Socket.IO handshake. The server checks the token and current active account/role against MongoDB, then joins the account to its private `user_<id>` room; Admin, Manager, and Staff accounts also join the `staff` room. Clients cannot join rooms by sending a user ID.

Events are invalidation notifications; clients fetch the authoritative records through their existing, role-protected REST endpoints:

- `catalog:changed` is a payload-free public event for product/category/promotion and product-stock changes.
- `orders:changed` (`{ type: "created" | "updated" | "cancelled" }`), `dashboard:changed`, and `inventory:changed` are sent only to staff.
- `order_status_updated` (`{ orderId, status, paymentStatus }`) and `order_info_updated` (`{ orderId }`) are sent only to the order owner's private room.
- `cart:changed` is sent only to the authenticated cart owner's private room.

Events are emitted only after successful mutation responses. Frontends re-fetch the currently displayed data after an event and after every socket reconnection, so changes made while offline are recovered without a page reload. Category create/update/delete operations require an Admin or Manager token.

# Authentication sessions

Login issues a JWT linked to a MongoDB-backed session. `POST /api/auth/logout` revokes that session; protected API and authenticated socket requests reject revoked sessions. Admin login transfers the token from the client app to the Admin app using origin- and window-checked `postMessage`, not a URL parameter. Local Admin development accepts client origins on ports 5173–5176; configure `VITE_ADMIN_URL` in the client app and `VITE_CLIENT_ORIGIN` in the Admin app for deployed app origins. Set matching `CLIENT_URL` and `ADMIN_URL` values in the server environment so API CORS and Socket.IO accept both frontend origins.

# Admin reports

`GET /api/dashboard/reports` is available to Admin, Manager, and Staff accounts. It accepts `from` and `to` calendar dates (`YYYY-MM-DD`), `groupBy` (`day`, `month`, or `year`), and the client `timezoneOffset` in minutes. The endpoint summarizes non-cancelled order revenue and product sales, order/customer metrics, best-selling products, stock and ingredient movements, and performance by period. Profit is an estimate based on product sales less ingredient cost recorded for deducted orders; it excludes operating expenses and may have incomplete cost coverage for orders without recorded stock deductions.
