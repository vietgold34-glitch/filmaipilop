@echo off
REM SAC - khoi dong Postgres/Redis/n8n bang Docker roi chay worker
cd /d %~dp0
docker compose up -d
if not exist node_modules call npm install
call npx prisma db push --skip-generate
call npx prisma generate
call npm run db:seed
call npm run sac -- check
start "SAC web" cmd /k npm run web
start "" http://localhost:3100
call npm run worker
