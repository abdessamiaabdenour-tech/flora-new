const apiToken = 'HpyPRfuhr4nPHF8tsj0Uo4LSKLghWqN58Ugxr2B1fTt8PEGjvBuhzeRrlfhCSdn7';
const tenantId = '6d189e64-3837-4a91-aeb8-89186bcd93ef';

const endpoints = [
    'https://api.zrexpress.app/api/v1/webhooks/endpoints',
    'https://api.zrexpress.app/api/v1/Webhooks/Endpoints',
    'https://api.zrexpress.app/api/v1/suppliers/webhooks/endpoints',
    'https://api.zrexpress.app/api/v1/Suppliers/webhooks/endpoints',
    'https://api.zrexpress.app/api/v1/webhooks',
    'https://api.zrexpress.app/api/v1/Webhooks',
    'https://api.zrexpress.app/api/v1/Suppliers/balance'
];

const auths = [
    { name: 'X-Api-Key', headers: { 'X-Api-Key': apiToken } },
    { name: 'Bearer', headers: { 'Authorization': `Bearer ${apiToken}` } },
    { name: 'X-API-KEY', headers: { 'X-API-KEY': apiToken } }
];

async function run() {
    for (const url of endpoints) {
        for (const auth of auths) {
            console.log(`\nTesting: [${auth.name}] ${url}`);
            try {
                const res = await fetch(url, {
                    method: url.includes('balance') ? 'GET' : 'POST',
                    headers: {
                        'accept': 'application/json',
                        'content-type': 'application/json',
                        'X-Tenant': tenantId,
                        ...auth.headers
                    },
                    body: url.includes('balance') ? undefined : JSON.stringify({
                        url: 'https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=manual-test',
                        eventTypes: ['parcel.state.updated']
                    })
                });
                const text = await res.text();
                console.log(`Status: ${res.status} | Res: ${text.substring(0, 100)}`);
                if (res.ok) {
                    console.log('--- SUCCESS ABOVE ---');
                }
            } catch (e) {
                console.log(`Error: ${e.message}`);
            }
        }
    }
}
run();
