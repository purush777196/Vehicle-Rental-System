# DriveSphere Backend (Spring Boot + PostgreSQL)

Project ID: `TCMAJA1289` | Base URL: `http://localhost:8080/api`

## Stack
- Java 21 / Spring Boot 3.4.3
- Spring Web, Data JPA, Validation, Actuator
- PostgreSQL 16 + Flyway migrations
- OpenAPI / Swagger UI (`/swagger-ui.html`)

## Local Setup
1. Copy `backend/.env.example` to `backend/.env` and set `DB_PASSWORD`.
2. Start PostgreSQL:
   ```powershell
   cd backend
   docker compose up -d
   ```
3. Run the API:
   ```powershell
   mvn spring-boot:run
   ```
4. Verify:
   - Health: `GET http://localhost:8080/api/health`
   - Tests: `mvn test`
