# Node.js Auth0 Authentication Demo

## Project Overview

This repository is a local demo of authentication with a Node.js/Express API and a React single-page app. It shows two login paths that both end in a server-side session:

- **Internal login**: email and password against in-memory demo users
- **External login**: Auth0, then backend verification of the Auth0 access token

After login, the UI displays the signed-in email and role. Users with the `admin` role also see an Admin Dashboard section. Session state is stored with `express-session` and checked through `/api/check-auth`.

The demo user list lives in memory. Restarting the backend resets Auth0 users that were added at runtime.

## Architecture & Auth Flow

The React app runs on `http://localhost:3000` and calls the Express API on `http://localhost:5000` with cookies enabled (`withCredentials: true`). CORS on the backend is limited to that frontend origin.

```mermaid
sequenceDiagram
    participant Browser as React app
    participant API as Express API
    participant Auth0 as Auth0

    Note over Browser,API: Internal login
    Browser->>API: POST /api/login (email, password)
    API->>API: Compare bcrypt hash and create session
    API-->>Browser: Session cookie and role

    Note over Browser,Auth0: Auth0 login
    Browser->>Auth0: Redirect to Auth0 login
    Auth0-->>Browser: Authenticated user and access token
    Browser->>API: POST /api/verify-auth0 with Bearer token
    API->>API: Validate JWT, match subject, create session
    API-->>Browser: Session cookie and role

    Browser->>API: GET /api/check-auth
    API-->>Browser: authenticated flag, email, and role
    Browser->>API: POST /api/logout
    API-->>Browser: Session destroyed
```

Flow details:

1. On load, the React app calls `GET /api/check-auth` to restore an existing session.
2. Internal login posts email and password to `POST /api/login`. The API looks up an internal demo user, compares the password with a bcrypt hash, and stores `{ email, role, isInternal }` in the session.
3. Auth0 login uses `@auth0/auth0-react`. After Auth0 succeeds, the app requests an access token and posts the Auth0 email and subject to `POST /api/verify-auth0` with `Authorization: Bearer <token>`.
4. The API validates the JWT (`audience`, issuer, RS256), checks that the token subject matches the posted `sub`, then creates a session. If the email is not already in the in-memory list, the API adds an external user with role `auth0user`.
5. The welcome screen shows the email and role. The Admin Dashboard block is rendered only when the role is `admin`.
6. Logout calls `POST /api/logout` to destroy the session. If the user signed in with Auth0, the app also calls Auth0 logout.

Roles used by the demo:

| Role | How it is assigned | UI behavior |
| --- | --- | --- |
| `admin` | Internal demo admin account | Welcome screen plus Admin Dashboard |
| `user` | Internal demo user accounts | Welcome screen with email and role |
| `auth0user` | New Auth0 users whose email is not already in the in-memory list | Welcome screen with email and role |

If an Auth0 account uses the same email as an existing internal demo user, the API reuses that user's stored role.

## Tech Stack

**Backend**

- Node.js
- Express
- `express-session` for server-side sessions
- `express-oauth2-jwt-bearer` for Auth0 JWT validation
- `bcryptjs` for hashing demo passwords
- `cors`, `dotenv`

**Frontend**

- React 18
- Create React App (`react-scripts`)
- `@auth0/auth0-react`
- Axios

## Environment Variables

Copy the example files and replace the placeholders. Do not commit real `.env` files.

### Backend (`backend/.env`)

See [`backend/.env.example`](backend/.env.example).

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | Secret used to sign the session cookie |
| `AUTH0_AUDIENCE` | Auth0 API identifier expected in access tokens |
| `AUTH0_ISSUER_BASE_URL` | Auth0 issuer URL, including the trailing slash |
| `DEMO_ADMIN_EMAIL` | Email for the internal admin demo account |
| `DEMO_ADMIN_PASSWORD` | Password for the internal admin demo account |
| `DEMO_USER_EMAIL` | Email for the first internal user demo account |
| `DEMO_USER_PASSWORD` | Password for the first internal user demo account |
| `DEMO_USER2_EMAIL` | Email for the second internal user demo account |
| `DEMO_USER2_PASSWORD` | Password for the second internal user demo account |
| `PORT` | Optional. API port. Defaults to `5000` |

Demo passwords are read from the environment at startup and stored as bcrypt hashes in memory.

### Frontend (`frontend/.env`)

See [`frontend/.env.example`](frontend/.env.example).

| Variable | Purpose |
| --- | --- |
| `REACT_APP_AUTH0_DOMAIN` | Auth0 tenant domain, without `https://` |
| `REACT_APP_AUTH0_CLIENT_ID` | Auth0 Single Page Application client ID |
| `REACT_APP_AUTH0_AUDIENCE` | Auth0 API identifier requested by the React app |

`REACT_APP_AUTH0_AUDIENCE` should match `AUTH0_AUDIENCE`.

## Local Setup / Run Instructions

### Prerequisites

- Node.js and npm
- An Auth0 tenant with:
  - A Single Page Application
  - An API whose identifier is used as the audience
  - Allowed Callback URLs, Logout URLs, and Web Origins set to `http://localhost:3000`

### 1. Configure environment files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit both files and replace the placeholder values.

### 2. Start the backend

```bash
cd backend
npm install
npm start
```

The API listens on `http://localhost:5000` by default. For auto-reload during development, use `npm run dev` (nodemon).

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:3000`.

### 4. Sign in

- **Internal Login**: use the demo admin or user email and password from `backend/.env`.
- **External Login**: choose **Login with Auth0** and complete the Auth0 flow.

The frontend production build can be created with `npm run build` from the `frontend` directory. The current UI and API URLs are set up for local development on ports 3000 and 5000.
