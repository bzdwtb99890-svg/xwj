@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-photoshop-cep.ps1"
if errorlevel 1 (
  echo.
  echo 安装失败。请右键以当前用户身份运行，或将错误信息发给开发者。
  pause
  exit /b 1
)
echo.
echo 安装完成。请完全重启 Photoshop。
pause
