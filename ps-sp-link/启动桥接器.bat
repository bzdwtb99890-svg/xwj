@echo off
setlocal
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo 未找到 Node.js/npm。请先安装 Node.js LTS，再重新运行此文件。
  pause
  exit /b 1
)

if not exist "node_modules\ws" (
  echo 首次启动：正在安装桥接器依赖...
  call npm install --omit=dev
  if errorlevel 1 (
    echo 依赖安装失败。请检查网络后重试。
    pause
    exit /b 1
  )
)

echo PS-SP Link bridge 已启动。不要关闭此窗口。
call npm run bridge
pause
