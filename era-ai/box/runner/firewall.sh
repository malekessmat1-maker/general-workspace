#!/usr/bin/env bash
# Host firewall for Era Box job containers. Run as root on the Docker host at every boot, BEFORE Docker starts:
# Docker brings the runner (and its jobs) back by itself after a reboot, but not these rules. Install it with
# era-box-firewall.service, next to this file. Safe to run again at any time, also while jobs run.
#
# Jobs get egress to the public internet only: they can't reach the cloud metadata service, private
# networks (the VCN, other Docker networks, the web app, Convex/DB on private addresses) or the host,
# except Caddy on 80/443 when ERA_BOX_HOST_ALIASES routes Era's domain to the host (hairpin-free callbacks).
#   ERA_BOX_BRIDGE  the jobs network's bridge interface (default erabox0). The rules go by its name, so they can be
#                   there before it is: if the runner has another name set, this needs the same one, or jobs run unfiltered.
set -euo pipefail
BR="${ERA_BOX_BRIDGE:-erabox0}"
iptables() { command iptables -w 30 "$@"; } # waits its turn if something else is changing the rules
ip6tables() { command ip6tables -w 30 "$@"; }

{
  echo "*filter"
  # Declaring a chain empties it; all of this takes effect at once, so there's never a moment without the rules.
  echo ":ERA-BOX - [0:0]"
  echo ":ERA-BOX-IN - [0:0]"

  # Forwarded traffic (container -> anywhere but the host).
  echo "-A ERA-BOX -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN"
  # Caddy published on the host's 80/443 (Docker DNATs that to Caddy's container): allowed, nothing else private.
  for port in 80 443; do
    echo "-A ERA-BOX -p tcp -m conntrack --ctstate DNAT --ctorigdstport $port -j RETURN"
  done
  for net in 169.254.0.0/16 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 127.0.0.0/8 224.0.0.0/4 0.0.0.0/8; do
    echo "-A ERA-BOX -d $net -j DROP"
  done
  echo "-A ERA-BOX -j RETURN"

  # Traffic to the host itself: only Caddy (80/443); DNS goes to the public resolvers set on the containers.
  echo "-A ERA-BOX-IN -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT"
  echo "-A ERA-BOX-IN -p tcp -m multiport --dports 80,443 -j ACCEPT"
  echo "-A ERA-BOX-IN -j DROP"
  echo "COMMIT"
} | iptables-restore -w 30 --noflush

# DOCKER-USER runs before Docker's own rules. Docker keeps it (and what's in it) if it's already there when it starts,
# and sends all forwarded traffic through it, except where it isn't the one that manages iptables.
iptables -N DOCKER-USER 2>/dev/null || true
iptables -C FORWARD -j DOCKER-USER 2>/dev/null || iptables -I FORWARD -j DOCKER-USER
iptables -C DOCKER-USER -i "$BR" -j ERA-BOX 2>/dev/null || iptables -I DOCKER-USER -i "$BR" -j ERA-BOX
iptables -C INPUT -i "$BR" -j ERA-BOX-IN 2>/dev/null || iptables -I INPUT -i "$BR" -j ERA-BOX-IN

# No IPv6 on the jobs network (the runner creates it IPv4-only); refuse it anyway, unless this host has none at all.
if [ -e /proc/net/if_inet6 ]; then
  for chain in FORWARD INPUT; do
    ip6tables -C "$chain" -i "$BR" -j DROP 2>/dev/null || ip6tables -I "$chain" -i "$BR" -j DROP
  done
fi
echo "Era Box firewall applied on $BR"
