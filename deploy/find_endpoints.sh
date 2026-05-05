#!/bin/bash
TOKEN="HpyPRfuhr4nPHF8tsj0Uo4LSKLghWqN58Ugxr2B1fTt8PEGjvBuhzeRrlfhCSdn7"
TENANT="6d189e64-3837-4a91-aeb8-89186bcd93ef"

URLs=(
  "https://api.zrexpress.app/api/v1/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/Webhooks/Endpoints"
  "https://api.zrexpress.app/api/v1/suppliers/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/Suppliers/webhooks/endpoints"
  "https://api.zrexpress.app/api/v1/webhooks"
  "https://api.zrexpress.app/api/v1/Webhooks"
)

echo "Searching for endpoints list..."

for url in "${URLs[@]}"; do
  echo "------------------------------------------------"
  echo "GET $url"
  
  # Try with X-Api-Key
  OUTPUT=$(curl -s -X GET "$url" \
       -H "accept: application/json" \
       -H "content-type: application/json" \
       -H "X-Api-Key: $TOKEN" \
       -H "X-Tenant: $TENANT")
       
  echo "  Result: ${OUTPUT:0:100}..."
  
  if [[ "$OUTPUT" == *"id"* ]]; then
     echo "  !!! FOUND ENDPOINTS HERE !!!"
  fi
done
