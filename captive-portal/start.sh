#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Ejecuta con sudo: sudo ./start.sh [INTERFAZ_WAN_OPCIONAL]"
  exit 1
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AP_IFACE="wlan0"
GATEWAY_IP="10.42.0.1"
PORTAL_PORT="${PORTAL_PORT:-8080}"
SESSION_TIMEOUT="${SESSION_TIMEOUT:-2h}"

# Detecta automáticamente la interfaz con internet (Ethernet o celular por USB Tethering), excluyendo wlan0
if [[ -n "${1:-}" ]]; then
  WAN_IFACE="$1"
else
  WAN_IFACE="$(ip route show default | awk '$5 != "wlan0" {print $5; exit}')"
fi

if [[ -z "$WAN_IFACE" ]]; then
  echo "ERROR: No se detectó ninguna interfaz con internet (Ethernet o USB Tethering)."
  echo "Conecta un cable Ethernet o comparte internet desde tu celular por USB y vuelve a intentar."
  exit 1
fi

echo "==> Interfaz WAN (internet): $WAN_IFACE"
echo "==> Interfaz AP (Wi-Fi):     $AP_IFACE ($GATEWAY_IP)"
echo "==> Tiempo de sesión:        $SESSION_TIMEOUT"

# Guardamos la interfaz WAN usada para limpiarla en stop.sh
mkdir -p "$DIR/.run"
echo "$WAN_IFACE" > "$DIR/.run/wan_iface"

# 1. Liberar wlan0 de NetworkManager temporalmente
if command -v nmcli >/dev/null 2>&1; then
  nmcli device set "$AP_IFACE" managed no || true
fi
rfkill unblock wifi || true

# 2. Configurar IP estática en wlan0
ip link set "$AP_IFACE" down || true
ip addr flush dev "$AP_IFACE"
ip addr add "${GATEWAY_IP}/24" dev "$AP_IFACE"
ip link set "$AP_IFACE" up

# 3. Habilitar IP forwarding
sysctl -w net.ipv4.ip_forward=1 >/dev/null

# 4. Cargar reglas nftables (bloqueo total + redirect puerto 80 + NAT para autorizados)
nft delete table inet captive 2>/dev/null || true
nft -f - <<EOF
table inet captive {
    set authorized_clients {
        type ipv4_addr
        flags timeout
    }

    chain prerouting {
        type nat hook prerouting priority dstnat; policy accept;
        # Redirige HTTP (puerto 80) de usuarios NO autorizados al portal cautivo
        iifname "${AP_IFACE}" ip saddr != @authorized_clients ip daddr != ${GATEWAY_IP} tcp dport 80 redirect to :${PORTAL_PORT}
    }

    chain forward {
        type filter hook forward priority filter; policy accept;
        # Permite tráfico de vuelta (establecido/relacionado) hacia clientes autorizados
        iifname "${WAN_IFACE}" oifname "${AP_IFACE}" ct state established,related accept
        # Permite salir a internet SOLO a clientes en @authorized_clients
        iifname "${AP_IFACE}" oifname "${WAN_IFACE}" ip saddr @authorized_clients accept
        # Rechaza al instante (TCP RST / ICMP) en vez de DROP silencioso para evitar cuelgues de 30s
        iifname "${AP_IFACE}" meta l4proto tcp reject with tcp reset
        iifname "${AP_IFACE}" reject with icmpx type admin-prohibited
    }

    chain postrouting {
        type nat hook postrouting priority srcnat; policy accept;
        oifname "${WAN_IFACE}" ip saddr 10.42.0.0/24 masquerade
    }
}
EOF

# Compatibilidad con UFW (activo por defecto en CachyOS) y Docker
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow in on "$AP_IFACE" to any port 67 proto udp >/dev/null || true
  ufw allow in on "$AP_IFACE" to any port 53 >/dev/null || true
  ufw allow in on "$AP_IFACE" to any port "$PORTAL_PORT" proto tcp >/dev/null || true
  ufw allow in on "$AP_IFACE" to any port 4321 proto tcp >/dev/null || true
  ufw allow in on "$AP_IFACE" to any port 3000 proto tcp >/dev/null || true
fi

if command -v iptables >/dev/null 2>&1; then
  iptables -C FORWARD -i "$AP_IFACE" -o "$WAN_IFACE" -j ACCEPT 2>/dev/null || iptables -I FORWARD 1 -i "$AP_IFACE" -o "$WAN_IFACE" -j ACCEPT
  iptables -C FORWARD -i "$WAN_IFACE" -o "$AP_IFACE" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT 2>/dev/null || iptables -I FORWARD 1 -i "$WAN_IFACE" -o "$AP_IFACE" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
fi

# 5. Iniciar dnsmasq (DHCP + DNS solo en wlan0)
dnsmasq -C "$DIR/dnsmasq.conf" --pid-file="$DIR/.run/dnsmasq.pid"

# 6. Iniciar servidor del portal cautivo temporal
PORTAL_PORT="$PORTAL_PORT" GATEWAY_IP="$GATEWAY_IP" SESSION_TIMEOUT="$SESSION_TIMEOUT" \
  node "$DIR/portal-server.mjs" > "$DIR/.run/portal.log" 2>&1 &
echo $! > "$DIR/.run/portal.pid"

# 7. Iniciar Access Point abierto con wpa_supplicant (evita conflicto de OpenSSL en hostapd)
rm -rf /run/wpa_supplicant_captive
wpa_supplicant -B -i "$AP_IFACE" -c "$DIR/wpa_ap.conf" -P "$DIR/.run/ap.pid"

echo ""
echo "============================================================"
echo "  HOTSPOT ACTIVO: 'Caja Trujillo Gratis' (sin contraseña)"
echo "  Portal temporal: http://${GATEWAY_IP}:${PORTAL_PORT}/portal"
echo "  Logs en vivo:    tail -f $DIR/.run/portal.log"
echo "  Para apagar:     sudo $DIR/stop.sh"
echo "============================================================"
