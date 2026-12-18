@echo off
rem Serves the Parallel Bible at http://parallel-bible.localhost:8765/ so the browser can install it as an app.
rem After installing once, the app works offline and this window is no longer needed.
start "" http://parallel-bible.localhost:8765/index.html
python -m http.server 8765 --bind 127.0.0.1 --directory "%~dp0."
