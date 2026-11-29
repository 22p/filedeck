#!/usr/bin/env bash
set -euo pipefail
IP="$(curl -fsS https://api.example.com/ip)"
curl -fsS -X PUT "https://api.example.com/v1/zones/${DNS_ZONE_ID}/records/${DNS_RECORD_ID}" \
  -H "Authorization: Bearer ${DNS_API_TOKEN}" \
  -H "Content-Type: application/json" \
  --data "{\"type\":\"A\",\"name\":\"${DNS_RECORD_NAME}\",\"content\":\"${IP}\",\"ttl\":120}"
echo "updated ${DNS_RECORD_NAME} -> ${IP}"
