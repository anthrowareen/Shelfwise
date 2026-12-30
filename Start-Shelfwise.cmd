@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1 || goto missing
where npm.cmd >nul 2>&1 || goto missing
echo Starting Shelfwise with PostgreSQL. Keep this window open.
echo Staff app http://127.0.0.1:4100/    Documentation http://127.0.0.1:4100/docs
if not exist "node_modules\tsx" (
  call npx.cmd --yes pnpm@10.15.1 install --frozen-lockfile || goto fail
)
if not exist "apps\web\dist\index.html" (
  call npm.cmd run build || goto fail
)
call npm.cmd start || goto fail
exit /b
:missing
echo Install Node.js 22.18 or newer, including npm, then try again.
:fail
pause
exit /b 1
