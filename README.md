# Cohleidoscope

Автономная система построения когерентного ряда целей на основе секвенции образов (Python 3.11+, FastAPI, Pydantic, NetworkX, SQLAlchemy, SQLite).

## Архитектура
- `backend/app/core/` — изолированное вычислительное ядро (Жаккар, разрыв циклов, алгоритм Кана, когерентность `K = 1 - C/M`, ранжирование `P(gi)`).
- `backend/app/schemas/` — Pydantic-схемы и проверка структурных инвариантов (`Ti != ∅`, `s ∈ {0,1,2}`, `α+β+γ = 1`).
- `backend/app/db/` — реляционная БД SQLite в 3НФ (`ANALYSIS_RUNS`, `IMAGES`, `EDGES`, `GOALS`, `RESOURCE_CONFLICTS`).
- `backend/data/` — два сид-кейса: `seed_edtech.json` (10 образов образовательной платформы) и `seed_relocation.json` (кейс переезда из отчётов по практикам).
- `backend/tests/` — модульные тесты (`pytest`).
- `frontend/` — веб-интерфейс (HTML/CSS/JS).

## Запуск локально
```bash
pip install -r requirements.txt
cd backend
PYTHONPATH=. uvicorn app.main:app --reload --port 8000
```
Открыть в браузере: `http://127.0.0.1:8000/`

## Запуск через Docker Compose
```bash
docker compose up --build
```

## Запуск тестов
```bash
cd backend
PYTHONPATH=. pytest -v
```
