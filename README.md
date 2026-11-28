# ReportSafe - Crime Reporting Platform

An anonymous, end-to-end encrypted crime and incident reporting platform with geospatial indexing (PostGIS) and rate limiting / session handling (Redis).

---

## 💻 Local Development (no Docker)

### Prerequisites
- Node.js 20+
- PostgreSQL + PostGIS running locally
- Redis running locally

### 1. Configure Environment
```powershell
cp .env.example .env
# Edit .env as needed (DATABASE_URL, REDIS_URL, secrets)
```

### 2. Install Dependencies & Set Up Database
```powershell
npm install
npm run db:setup
```

### 3. Start All Services
```powershell
npm run dev
```

| Service | URL |
|---|---|
| **Backend API** | http://localhost:3001/ |
| **Web Dashboard** | http://localhost:5173/ |

The dashboard uses same-origin `/api` requests by default. Vite proxies these requests
to the local API during development, and Caddy routes them to the API in production.
Set `VITE_API_URL` only when the dashboard must use an API hosted on a different origin.

### 4. Verify the API
```powershell
curl http://localhost:3001/health
```

> **Note on port 3000**: Windows (with Hyper-V / Docker Desktop) reserves port 3000 at the OS level, making it unavailable to user-space processes. The API dev server uses port **3001** to work around this. Docker containers are unaffected and still use 3000 internally.

---

## 🐳 Quick Start with Docker

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.

### 1. Configure Environment
Copy the example environment file if you haven't already:
```powershell
cp .env.example .env
```

### 2. Start Services
To build and start all services (**PostgreSQL + PostGIS**, **Redis**, and **API**):
```powershell
docker-compose up --build -d
```

### 3. Run Database Migrations & Seeds
Run Drizzle migrations inside the API container:
```powershell
docker-compose exec api npm run db:migrate
```

*(Optional)* Seed initial baseline police stations and areas:
```powershell
docker-compose exec api npm run db:seed
```

### 4. Verify the API
Open your browser or run:
```powershell
curl http://localhost:3000/health
```

---

## 🛠️ Docker Management Commands

| Action | Command |
|---|---|
| **View logs** | `docker-compose logs -f api` |
| **View all logs** | `docker-compose logs -f` |
| **Stop containers** | `docker-compose down` |
| **Stop and wipe database volumes** | `docker-compose down -v` |
| **Development mode (live code reload)** | `docker-compose -f docker-compose.yml -f docker-compose.dev.yml up` |
| **Run migrations** | `docker-compose exec api npm run db:migrate` |
| **Run tests** | `docker-compose exec api npm test` |
| **Access PostgreSQL CLI** | `docker-compose exec db psql -U reportsafe -d reportsafe` |
| **Access Redis CLI** | `docker-compose exec redis redis-cli` |
