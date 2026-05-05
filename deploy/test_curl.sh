#!/bin/bash
TOKEN="HpyPRfuhr4nPHF8tsj0Uo4LSKLghWqN58Ugxr2B1fTt8PEGjvBuhzeRrlfhCSdn7"
TENANT="6d189e64-3837-4a91-aeb8-89186bcd93ef"

echo "Testing with Token: ${TOKEN:0:5}..."
echo "Testing with Tenant: ${TENANT}"

URLs=(
  "https://api.zrexpress.app/api/v1/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/Webhooks/Endpoints"
  "https://api.zrexpress.app/api/v1/suppliers/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/Suppliers/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/webhooks"
  "https://api.zrexpress.app/api/v1/Webhooks"
)

for url in "${URLs[@]}"; do
  echo "------------------------------------------------"
  echo "Testing: $url"
  
  # Try with Bearer
  echo "  Auth: Bearer"
  curl -s -o /dev/null -w "    Status: %{http_code}\n" -X POST "$url" \
       -H "accept: application/json" \
       -H "content-type: application/json" \
       -H "Authorization: Bearer $TOKEN" \
       -H "X-Tenant: $TENANT" \
       -d '{"url": "https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=curl-test", "eventTypes": ["parcel.state.updated"]}'

  # Try with X-Api-Key
  echo "  Auth: X-Api-Key"
  curl -s -o /dev/null -w "    Status: %{http_code}\n" -X POST "$url" \
       -H "accept: application/json" \
       -H "content-type: application/json" \
       -H "X-Api-Key: $TOKEN" \
       -H "X-Tenant: $TENANT" \
       -d '{"url": "https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=curl-test", "eventTypes": ["parcel.state.updated"]}'
done
