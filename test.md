# Expense Tracker Interview

## Bugs
[X] Dashboard - can't delete expense from dashboard
[X] Dashboard - edit expense on dashboard takes you to expense list
[X] Expenses - Date input - changing to the day before
[] Number validation - scientific notation is accepted
[] Number validation - precision digits and rounding

## Test Plan

### Backend
- Unit tests for services
- Integration tests for API

### Frontend
- Unit test components 
- E2E with playwright

## Run with Docker
### Prerequisites
Uses Docker 20.10+ & Docker Compose 2.0+

### Usage

```bash
docker compose up --build -d
```

Access the application at http://localhost:5173. Database will be automatically migrated and seeded.

## Run tests in CI
Now we have a github actions file that allows tests to be run in CI
