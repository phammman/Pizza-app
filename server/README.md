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
