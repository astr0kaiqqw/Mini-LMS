# Architecture

Picture: [img/architecture.png](img/architecture.png). Deploy details: [DEPLOY.md](DEPLOY.md).

```mermaid
flowchart LR
    U[Browser<br/>student · teacher · admin]
    subgraph V[Vercel — one domain]
        F[Frontend<br/>React 19 + TypeScript + Vite<br/>static files]
        B[Backend<br/>FastAPI + SQLAlchemy<br/>Python function /api/*]
    end
    D[(PostgreSQL 17<br/>Neon)]
    YT[YouTube<br/>IFrame Player API]
    GH[GitHub<br/>team repository]

    U -->|HTTPS pages| F
    U -->|JSON + session cookie| B
    B -->|SQL| D
    U -->|lesson video| YT
    GH -->|new commit → build:<br/>Alembic migrations, seed, frontend| V
```

| Layer | Technology | Role |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, React Router | Pages, forms, YouTube player with watch tracking |
| Backend | FastAPI, Pydantic, SQLAlchemy 2 | REST API under `/api`, roles and rules on the server, HttpOnly session cookie |
| Database | PostgreSQL 17, Alembic migrations | 15+ tables: users, roles, courses, lessons, progress, grades, quizzes |
| Hosting | Vercel (frontend + Python function), Neon Postgres | Public site, auto-deploy from GitHub |
| Local run | Docker Compose | `make up` starts Postgres, backend and frontend |
| Quality | pytest, GitHub Actions, OWASP ZAP | Acceptance tests and a security scan on every push |
