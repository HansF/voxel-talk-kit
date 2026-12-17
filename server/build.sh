#!/bin/sh
# Bouwt de servers voor alle platformen naar ../bin/. Alleen voor wie de server wil aanpassen: gebruikers hebben dit niet nodig.
# Vereist Go (https://go.dev/dl/). Gebruik:  cd server && ./build.sh
set -e
cd "$(dirname "$0")"
OUT=../bin; mkdir -p "$OUT"
for t in linux/amd64 darwin/amd64 darwin/arm64 windows/amd64; do   # Windows op ARM draait de amd64-versie via emulatie
  os=${t%/*}; arch=${t#*/}; ext=""; [ "$os" = windows ] && ext=".exe"
  CGO_ENABLED=0 GOOS=$os GOARCH=$arch go build -trimpath -ldflags "-s -w" -o "$OUT/talk-$os-$arch$ext" .
  echo "gebouwd: talk-$os-$arch$ext"
done
