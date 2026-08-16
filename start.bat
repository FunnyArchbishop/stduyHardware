@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   硬件学习助手 / Hardware Study Companion
echo ============================================
echo [1/2] 构建网站数据 (node build.js) ...
node build.js
if errorlevel 1 goto :err
echo.
echo [2/2] 启动本地服务器 ...
node server.js
goto :eof

:err
echo.
echo 构建失败，请检查上面的错误信息。
pause >nul
