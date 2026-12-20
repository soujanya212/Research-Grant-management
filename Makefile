.PHONY: help backend-install backend-run test frontend-install frontend-run docker-up docker-down health-check

help:
	@echo "Research Grant Management System - Commands"
	@echo "  make backend-install   Install backend python dependencies"
	@echo "  make backend-run       Start backend FastAPI server on port 8000"
	@echo "  make test              Run backend unit and integration tests"
	@echo "  make health-check      Verify backend /health check with live probe"
	@echo "  make frontend-install  Install frontend node dependencies"
	@echo "  make frontend-run      Start Next.js development server on port 3000"
	@echo "  make docker-up         Run full stack with docker-compose"
	@echo "  make docker-down       Stop docker containers"

backend-install:
	cd backend && pip install -r requirements.txt

backend-run:
	cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

test:
	python -m pytest backend/app/tests -v

health-check:
	python backend/test_server.py

frontend-install:
	cd frontend && npm install

frontend-run:
	cd frontend && npm run dev

docker-up:
	docker-compose up --build -d

docker-down:
	docker-compose down
