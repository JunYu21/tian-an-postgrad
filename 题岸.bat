@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "PORT=8787"
set "URL=http://127.0.0.1:%PORT%"
set "LOG=.wrangler\dev.log"
set "PIDFILE=.wrangler\dev.pid"

REM ============================================================
REM  题岸 · 本地一键开关
REM  服务未运行：后台静默启动本地服务（wrangler dev 本地模拟
REM  D1 + KV + 静态资源），就绪后自动打开浏览器。
REM  服务已在运行：停止本地服务（只结束 node / workerd / cmd 进程）。
REM  本地数据保存在 .wrangler\state 目录，不会上传到任何地方。
REM ============================================================

call :is_ready
if errorlevel 1 goto start_server_check

echo 题岸本地服务正在运行，正在停止...
if not exist "%PIDFILE%" goto stop_fallback
set "PID="
set /p PID=<"%PIDFILE%"
if defined PID call :kill %PID%
del /f /q "%PIDFILE%" >nul 2>nul

:stop_fallback
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do call :kill %%P

set /a TRIES=0
:stop_wait
call :is_ready
if errorlevel 1 goto stop_done
set /a TRIES+=1
if %TRIES% GEQ 10 goto stop_done
ping -n 2 127.0.0.1 >nul
goto stop_wait

:stop_done
call :is_ready
if not errorlevel 1 (
  echo.
  echo [错误] 服务未能停止，请手动结束占用 %PORT% 端口的进程。
  echo.
  pause
  exit /b 1
)
echo 题岸本地服务已停止。再次双击可重新启动。
ping -n 2 127.0.0.1 >nul
exit /b 0

:start_server_check
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [错误] 没有找到 Node.js，请先安装 Node.js 20 或更高版本：https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\wrangler" (
  echo 首次运行，正在安装依赖（只需一次，约 1~2 分钟）...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络后重试。
    pause
    exit /b 1
  )
)

set "NEED_BUILD=0"
call :check_build
if errorlevel 1 set "NEED_BUILD=1"
if "%NEED_BUILD%"=="0" goto start_server

echo 正在构建前端...
call npm run build
if errorlevel 1 (
  echo [错误] 前端构建失败，请查看上方的报错信息。
  pause
  exit /b 1
)

:start_server
if not exist ".wrangler" mkdir ".wrangler"
if exist "%LOG%" del /f /q "%LOG%" >nul 2>nul
powershell -NoProfile -Command "$p = Start-Process -WindowStyle Hidden -FilePath 'cmd.exe' -ArgumentList '/c','npx wrangler dev --port %PORT% --ip 127.0.0.1 >> %LOG% 2>&1' -WorkingDirectory '%~dp0' -PassThru; Set-Content -Path '%PIDFILE%' -Value $p.Id -Encoding ascii"

set /a TRIES=0
:wait
call :is_ready
if not errorlevel 1 (
  start "" "%URL%"
  exit /b 0
)
set /a TRIES+=1
if %TRIES% GEQ 60 (
  echo.
  echo [错误] 服务启动超时。日志（%LOG%）：
  echo --------------------------------------------------
  if exist "%LOG%" type "%LOG%"
  echo --------------------------------------------------
  pause
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto wait

:check_build
if not exist "dist\index.html" exit /b 1
powershell -NoProfile -Command "$d = (Get-Item 'dist\index.html').LastWriteTimeUtc; $n = (Get-ChildItem -Path 'src','index.html','package.json','vite.config.ts' -Recurse -File | Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum; if ($n -gt $d) { exit 1 } else { exit 0 }"
exit /b %errorlevel%

:is_ready
curl -s -m 2 "%URL%/api/health" 2>nul | findstr /c:"ok" >nul
exit /b %errorlevel%

:kill
if "%~1"=="" exit /b 0
set "IMG="
for /f "tokens=1 delims=," %%I in ('tasklist /fi "PID eq %~1" /nh /fo csv 2^>nul') do set "IMG=%%~I"
if /i "%IMG%"=="node.exe" taskkill /F /T /PID %~1 >nul 2>nul
if /i "%IMG%"=="workerd.exe" taskkill /F /T /PID %~1 >nul 2>nul
if /i "%IMG%"=="cmd.exe" taskkill /F /T /PID %~1 >nul 2>nul
exit /b 0
