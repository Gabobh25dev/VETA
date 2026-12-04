#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Ejecuta con sudo: sudo ./stop.sh"
  exit 1
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AP_IFACE="wlan0"
WAN_IFACE=""

if [[ -f "$DIR/.run/wan_iface" ]]; then
  WAN_IFACE="$(cat "$DIR/.run/wan_iface")"
fi

echo "==> Deteniendo servicios del portal cautivo..."

# Reportar al instante al backend que el hotspot se apagó (0 usuarios conectados)
VETA_API_URL="${VETA_API_URL:-https://caja-api.eddux.dev}"
HOTSPOT_CODE="${HOTSPOT_CODE:-HS-TRU-UPAO-01}"
if command -v curl >/dev/null 2>&1; then
  curl -sS --max-time 3 -X POST "${VETA_API_URL}/api/analytics/live-presence" \
    -H "Content-Type: application/json" \
    -d "{\"hotspotCodigo\":\"${HOTSPOT_CODE}\",\"online\":false,\"activeConnections\":0,\"clients\":[]}" >/dev/null 2>&1 || true
fi

for pidfile in "$DIR/.run/ap.pid" "$DIR/.run/hostapd.pid" "$DIR/.run/dnsmasq.pid" "$DIR/.run/portal.pid"; do
  if [[ -f "$pidfile" ]]; then
    PID="$(cat "$pidfile")"
    kill "$PID" 2>/dev/null || true
    rm -f "$pidfile"
  fi
done
rm -rf /run/wpa_supplicant_captive

# Limpiar reglas nftables
nft delete table inet captive 2>/dev/null || true

# Limpiar reglas temporales de UFW (si estaba activo)
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw delete allow in on "$AP_IFACE" to any port 67 proto udp >/dev/null 2>&1 || true
  ufw delete allow in on "$AP_IFACE" to any port 53 >/dev/null 2>&1 || true
  ufw delete allow in on "$AP_IFACE" to any port 8080 proto tcp >/dev/null 2>&1 || true
  ufw delete allow in on "$AP_IFACE" to any port 4321 proto tcp >/dev/null 2>&1 || true
  ufw delete allow in on "$AP_IFACE" to any port 3000 proto tcp >/dev/null 2>&1 || true
fi

# Limpiar reglas temporales de iptables (si existían)
if [[ -n "$WAN_IFACE" ]] && command -v iptables >/dev/null 2>&1; then
  iptables -D FORWARD -i "$AP_IFACE" -o "$WAN_IFACE" -j ACCEPT 2>/dev/null || true
  iptables -D FORWARD -i "$WAN_IFACE" -o "$AP_IFACE" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT 2>/dev/null || true
fi

# Devolver wlan0 a NetworkManager
ip addr flush dev "$AP_IFACE" 2>/dev/null || true
if command -v nmcli >/dev/null 2>&1; then
  nmcli device set "$AP_IFACE" managed yes || true
fi

rm -rf "$DIR/.run"
echo "==> Portal detenido y wlan0 devuelta a NetworkManager."
