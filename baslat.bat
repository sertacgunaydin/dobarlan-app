@echo off
title Dobarlan PWA - Yerel Sunucu (Port 5143)
cd /d "%~dp0"
echo Dobarlan PWA baslatiliyor: http://localhost:5143
echo Kapatmak icin bu pencereyi kapatabilir veya Ctrl+C basabilirsiniz.
start "" http://localhost:5143
python -m http.server 5143
