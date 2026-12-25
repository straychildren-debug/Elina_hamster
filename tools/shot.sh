#!/bin/bash
# снимок страницы: tools/shot.sh "<url>" out.png W H [мс]
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --hide-scrollbars --force-device-scale-factor=1 --window-size=$3,$4 --virtual-time-budget=${5:-4000} --user-data-dir="$TEMP/elina-shot-$RANDOM" --screenshot="$2" "$1" >/dev/null 2>&1
