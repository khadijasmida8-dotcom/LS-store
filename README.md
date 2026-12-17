# LS Store

Online store for vintage clothing: React (Vite) + Express + MongoDB, JWT authentication.
our team:
Khadija smida
Bedis atyeoui
ahmed bouricha

## Run locally
1. `npm install` (in the root, and in `server/` and `client/` if needed)
2. In `server/`, copy `.env.example` to `.env` and fill in the values (MongoDB URI, JWT_SECRET, admin account)
3. `cd server && npm run seed:admin` (creates the admin account)
4. From the root: `npm run dev` (client on http://localhost:5173, API on port 5001)

## Structure
- `client/`: React app (pages, components, AuthContext)
- `server/`: Express API (routes, models, middleware)
- `shared/`: business rules shared by both
- 
