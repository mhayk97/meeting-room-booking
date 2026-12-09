# Meeting room booking

A single-page app for booking one meeting room. The working day is 09:00–18:00. There is no backend: [MSW](https://mswjs.io/) answers the API in the browser, and bookings are kept in memory. Refreshing the page restores the seed data.

**Live demo:** https://meeting-room-booking-lyart.vercel.app/

**Time spent:** about 5.5 hours of active work, excluding breaks

## Setup

Requires Node.js 20.19+ (20.x) or 22.12+, and npm

```bash
npm ci
npm run dev
```

The app is at [http://localhost:5173](http://localhost:5173). The selected day is kept in `?date=YYYY-MM-DD`.

```bash
npm run build
npm run preview
```

The production build uses the same mock API, so the preview works without a server.

## Tech stack

React 19, TypeScript, Vite, TanStack Query, React Hook Form, Downshift, Radix UI, Zod, MSW, Vitest, and Testing Library. Styling is CSS modules with shared tokens.

## Architecture

```
src/app                        shell, providers, and the query client
src/features/bookings/domain   booking rules, time, and availability
src/features/bookings/api      HTTP contract and client
src/features/bookings/hooks    queries and mutations
src/features/bookings/lib      form mapping, schedule, time suggestions
src/features/bookings/components
src/pages                      the day page
src/shared                     HTTP client and UI primitives
src/mocks                      in-memory store, handlers, and seed data
```

Booking rules are pure functions. The form and the mock API both call them, so the two sides do not drift. The page owns server state through TanStack Query. The dialog owns its draft through React Hook Form and a resolver over those rules. Shared components know nothing about bookings.

The selected day is written to the query string with `replaceState`, so stepping through days does not fill the history and other parameters stay put. An invalid `?date=` falls back to today.

Times are strict `HH:mm`. The five-minute list is only suggestions. A free gap such as 10:03–10:33 can be booked, and choosing it fills those exact times. A typed start moves the end only once a bookable time is committed.

## Functionality

- Browse a day as a timeline of bookings, past time, and free gaps.
- Create, edit, and delete a booking. The title is optional and limited to 100 characters.
- Enforce the working day, a start before the end, a duration from 30 minutes to 2 hours, and no overlaps. Touching edges, such as 10:00–11:00 and 11:00–12:00, are allowed.
- Block past dates and times. A booking that has started is read-only.
- Edit a booking onto another day. It is checked against that day, and a successful save follows it there.
- On a conflict, keep the entered values, explain what happened, and refresh the schedule.
- On a missing or already-started booking, explain the failure and stop a retry that cannot succeed.
- Show a loading skeleton, an empty day, and a retryable error for the schedule. Saving and deleting show a pending state and keep the form from being submitted twice.
- Adapt the layout to a narrow screen. Controls are labelled, dialogs keep focus, and a skip link jumps to the schedule.

## Testing

```bash
npm test            # Vitest in watch mode
npm run test:run    # one run
npm run typecheck
npm run lint
npm run format:check
npm run build
```

Domain rules, the mock handlers, and the main page flows are covered, including a conflict and a successful retry on another time.

## Mock API

MSW starts before the app renders, in development and in the production build. Requests go to `/api` unless `VITE_API_BASE_URL` is set.

| Method | Path | Success |
| --- | --- | --- |
| `GET` | `/api/bookings?date=YYYY-MM-DD` | `200` and that day's bookings |
| `POST` | `/api/bookings` | `201` and the created booking |
| `PATCH` | `/api/bookings/:id` | `200` and the updated booking |
| `DELETE` | `/api/bookings/:id` | `204` |

Each handler waits a random 100–399 ms. A malformed request is `400`. A booking that has started cannot be changed or deleted (`403`). An unknown id is `404`. A request that breaks the booking rules is `422`, with field errors. An overlap on an otherwise valid request is `409`.

The store starts with a few bookings for today and tomorrow. It is a module-level array. Nothing is written to `localStorage` or a server, so a refresh loads the seed again and drops anything created in the session.

## Reproducing a 409

Open [http://localhost:5173/?simulateConflict=true](http://localhost:5173/?simulateConflict=true) and create a booking that would otherwise succeed.

The flag is read once, when the mock API starts. That create inserts a booking titled "Booked by someone else" over the first free part of the requested slot, then the normal overlap check returns `409`. The form keeps what you typed, shows the conflict, and reloads that day. An invalid request does not use up the flag. After it has fired, reload with the same query parameter to arm it again.

## Assumptions

- There is one room, one local timezone, and no accounts.
- The day runs from 09:00 to 18:00. A booking is from 30 minutes to 2 hours.
- A booking becomes read-only at its start, including one that starts at the current minute.
- An empty title clears a stored title on update.
- The five-minute dropdown is a convenience. The rules accept any minute.
- The mock is the API the deployed demo talks to.

## Not implemented

- Persistence across refreshes
- Authentication
- More than one room
- Notifications
