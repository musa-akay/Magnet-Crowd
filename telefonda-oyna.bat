@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  MAGNET CROWD - telefonda oynamak icin
echo  Telefon bu bilgisayarla AYNI Wi-Fi aginda olmali.
echo  Telefonun tarayicisina su adreslerden birini yazin:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=*" %%b in ("%%a") do echo     http://%%b:8080
echo.
echo  Bilgisayarda oynamak icin: http://localhost:8080
echo  Kapatmak icin bu pencereyi kapatin.
echo.
python -m http.server 8080 --bind 0.0.0.0
pause
