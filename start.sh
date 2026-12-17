#!/bin/sh
# Start de presentatie (Linux en macOS). Geen Python of Node nodig: de server staat klaar in bin/.
#   ./start.sh            gsm als afstandsbediening via dezelfde wifi
#   ./start.sh --tunnel   gsm via een wegwerp-tunnel van Cloudflare (werkt op elk netwerk, vraagt cloudflared)
#   ./start.sh check      controleer talk/content.js en talk/SCRIPT.md
cd "$(dirname "$0")" || exit 1
case "$(uname -s)" in
  Darwin) os=darwin ;;
  Linux)  os=linux ;;
  *) echo "Onbekend systeem: $(uname -s). Op Windows: dubbelklik start.bat"; exit 1 ;;
esac
case "$(uname -m)" in
  arm64|aarch64) arch=arm64 ;;
  *) arch=amd64 ;;
esac
bin="bin/talk-$os-$arch"
[ -f "$bin" ] || { [ "$os" = linux ] && arch=amd64 && bin="bin/talk-$os-$arch"; }
if [ ! -f "$bin" ]; then echo "Geen server voor $os/$arch in bin/. Zie docs/troubleshooting.md."; exit 1; fi
chmod +x "$bin" 2>/dev/null
[ "$os" = darwin ] && xattr -d com.apple.quarantine "$bin" 2>/dev/null   # een gedownloade zip markeert het bestand als 'onbekend'
if [ "$1" = check ]; then exec "$bin" check; fi
exec "$bin" --open "$@"
