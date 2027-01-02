#!/usr/bin/env bash
# Host firewall for Era Box job containers (run as root on the Docker host, after the runner has created
# its network, and again after each reboot, e.g. from a systemd unit or cloud-init).
#
# Jobs get egress to the public internet only: they can't reach the cloud metadata service, private
# networks (the VCN, other Docker networks, the web app, Convex/DB on private addresses) or the host,
# except Caddy on 80/443 when ERA_BOX_HOST_ALIASES routes Era's domain to the host (hairpin-free callbacks).
#   ERA_BOX_BRIDGE  the jobs network's bridge interface (default erabox0, as the runner names it)
set -euo pipefail
BR="${ERA_BOX_BRIDGE:-erabox0}"
ip link show "$BR" >/dev/null 2>&1 || { echo "no interface $BR yet: start the runner first" >&2; exit 1; }

# Forwarded traffic (container -> anywhere but the host). DOCKER-USER runs before Docker's own rules.
iptables -N ERA-BOX 2>/dev/null || iptables -F ERA-BOX
iptables -A ERA-BOX -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
# Caddy published on the host's 80/443 (Docker DNATs that to Caddy's container): allowed, nothing else private.
for port in 80 443; do
  iptables -A ERA-BOX -p tcp -m conntrack --ctstate DNAT --ctorigdstport "$port" -j RETURN
done
for net in 169.254.0.0/16 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 127.0.0.0/8 224.0.0.0/4 0.0.0.0/8; do
  iptables -A ERA-BOX -d "$net" -j DROP
done
iptables -A ERA-BOX -j RETURN
iptables -C DOCKER-USER -i "$BR" -j ERA-BOX 2>/dev/null || iptables -I DOCKER-USER -i "$BR" -j ERA-BOX

# Traffic to the host itself: only Caddy (80/443); DNS goes to the public resolvers set on the containers.
iptables -N ERA-BOX-IN 2>/dev/null || iptables -F ERA-BOX-IN
iptables -A ERA-BOX-IN -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A ERA-BOX-IN -p tcp -m multiport --dports 80,443 -j ACCEPT
iptables -A ERA-BOX-IN -j DROP
iptables -C INPUT -i "$BR" -j ERA-BOX-IN 2>/dev/null || iptables -I INPUT -i "$BR" -j ERA-BOX-IN

# No IPv6 on the jobs network (the runner creates it IPv4-only); refuse it anyway.
ip6tables -C FORWARD -i "$BR" -j DROP 2>/dev/null || ip6tables -I FORWARD -i "$BR" -j DROP 2>/dev/null || true
echo "Era Box firewall applied on $BR"
