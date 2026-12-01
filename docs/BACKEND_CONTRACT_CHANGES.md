# Backend contract changes required by the frontend

This is a proposal only. No backend source code or frontend calls to these proposed contracts have been added. Existing behavior described below was checked against the read-only Spring Boot controllers in `SIRIUS`.

## Hotel Grid: filter by selected hotel

- **Existing endpoint:** `GET /api/hotel-grid?startDate={date}&endDate={date}`.
- **Existing behavior:** accepts only the date range; the current response may include rooms/reservations from more than one hotel for administrators.
- **Required behavior:** return the grid for one explicitly selected hotel, after validating that the authenticated user may access that hotel.
- **Proposed request:** add required positive query parameter `hotelId`.
- **Expected response:** existing `HotelGridResponse` shape restricted to rooms and reservations belonging to `hotelId`; no response schema change is required.
- **Reason:** prevent cross-hotel rows and stale/mixed grid data when the application hotel context changes.
- **Frontend until contract exists:** keep calling the current date-only endpoint and filter the response by each row's `hotelId` when that field is present. This is a compatibility fallback, not a substitute for server-side access filtering.

## Reservations by status: filter by selected hotel

- **Existing endpoint:** `GET /api/reservations/status/{status}`.
- **Existing behavior:** accepts only the reservation status and can return reservations spanning hotels for administrators.
- **Required behavior:** return matching reservations only from the selected, authorized hotel.
- **Proposed request:** add required positive query parameter `hotelId`.
- **Expected response:** existing `ReservationResponse[]`, containing only the requested status and hotel.
- **Reason:** In House, check-in/out and related status views need to follow the selected hotel; frontend filtering alone loads unnecessary cross-hotel data.
- **Frontend until contract exists:** retain the current endpoint and filter by `reservation.room.hotelId` where available. Never assume an unverified query parameter is accepted.

## Reservation collection: filter by selected hotel

- **Existing endpoint:** `GET /api/reservations`.
- **Existing behavior:** accepts no hotel filter; frontend search and report views may receive reservations from every hotel the user can access.
- **Required behavior:** allow a selected-hotel-scoped reservation collection for single-hotel views.
- **Proposed request:** add optional positive `hotelId` query parameter; when present, validate hotel access and return only its reservations. Omitting it preserves current multi-hotel behavior for callers that need it.
- **Expected response:** existing `ReservationResponse[]` shape.
- **Reason:** avoid downloading cross-hotel collections for Search and report views as data volume grows while preserving explicit multi-hotel use cases.
- **Frontend until contract exists:** filter the existing response using `reservation.room.hotelId` and do not send the proposed parameter.

## Accruals by hotel: retrieve all accruals

- **Existing endpoints:** `GET /api/accruals` and `GET /api/accruals/hotel/{hotelId}/unassigned`.
- **Existing behavior:** the first returns the broad collection; the hotel-scoped route returns only unassigned accruals. There is no confirmed endpoint for all accruals of one hotel.
- **Required behavior:** retrieve all accruals belonging to one selected, authorized hotel, including both folio-assigned and unassigned records.
- **Proposed request:** `GET /api/accruals/hotel/{hotelId}`.
- **Expected response:** existing `AccrualResponse[]`, limited to the requested hotel and preserving the existing `active`, `folioId`, and `reservationId` fields.
- **Reason:** support hotel-aware financial views and avoid downloading every hotel's financial records.
- **Frontend until contract exists:** use currently supported operations only; where a broad response is already required, filter by its `hotelId` field. Do not call the proposed route before backend implementation.

## Check-in list: filter by selected hotel

- **Existing endpoint:** `GET /api/reservations/check-in?date={date}`.
- **Existing behavior:** returns check-ins for the requested date and has no hotel filter.
- **Required behavior:** return check-ins only for one selected hotel the authenticated user may access.
- **Proposed request:** add required positive `hotelId` query parameter.
- **Expected response:** the current `ReservationCheckInResponse[]` shape, restricted to the hotel.
- **Reason:** avoid loading all hotels for a date in a single-hotel check-in workflow.
- **Frontend until contract exists:** filter current response using the existing hotel-scoped room list and each response's `roomId`.

## Check-out list: filter by selected hotel

- **Existing endpoint:** `GET /api/reservations/check-out?date={date}`.
- **Existing behavior:** returns check-outs for the requested date and has no hotel filter.
- **Required behavior:** return check-outs only for one selected hotel the authenticated user may access.
- **Proposed request:** add required positive `hotelId` query parameter.
- **Expected response:** the current `ReservationCheckOutResponse[]` shape, restricted to the hotel.
- **Reason:** keep operational and financial data scoped to the active hotel and reduce cross-hotel payloads.
- **Frontend until contract exists:** filter response using the existing hotel-scoped room list and each response's `roomId`.

## Existing hotel-scoped endpoints to reuse

The backend already exposes hotel-scoped operations used by the frontend, including `GET /api/folios/hotel/{hotelId}`, `GET /api/rooms/hotel/{hotelId}`, `GET /api/room-category/by-hotel/{hotelId}`, and group search/managers with optional `hotelId`. Prefer these existing contracts instead of adding duplicate filters. For `GET /api/folios`, administrators may receive multiple hotels, so frontend consumers should use the existing hotel route when it satisfies the screen's needs.

The existing profile search and duplicate-scan endpoints already accept an optional `hotelId`; use that supported parameter for the selected hotel's guest list. Group search already accepts `hotelId` and remains selected-hotel scoped. General profile records are shared across bookings, so reservation details continue to load a guest profile by ID and use the reservation's hotel for hotel-specific balance accounts.

## In House financial summary

- **Existing frontend-compatible operations:** `GET /api/folios/hotel/{hotelId}` and `GET /api/accruals/hotel/{hotelId}/unassigned`.
- **Existing behavior:** the folio route returns hotel folios; the accrual route returns only accruals without a folio (including inactive records, which callers must filter by `active`). There is no server-computed In House balance summary.
- **Current frontend calculation:** for each In House reservation, sum balances from its OPEN folios, then add amounts from its active, unassigned accruals. Attached accruals are already included in folio balances and must not be counted twice. Any failed financial request marks all displayed amounts unavailable instead of showing partial totals or zeroes.
- **Proposed contract:** add an authorized hotel-scoped summary operation returning `{ reservationId, balance }` for currently In House reservations. The server should calculate from the same ledger rules and currency precision, validate hotel access, and avoid exposing other hotels' totals.
- **Frontend until contract exists:** use only the two existing hotel-scoped operations above. The frontend does not call the proposed summary operation.
