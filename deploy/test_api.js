const { Pool } = require('pg');
const fetch = require('node-fetch');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function runDiagnostic() {
    const client = await pool.connect();
    try {
        const res = await client.query('SELECT * FROM merchants ORDER BY created_at DESC LIMIT 1');
        const merchant = res.rows[0];
        if (!merchant) {
            console.error("No merchant found in DB");
            return;
        }

        const apiToken = merchant.zr_api_key;
        const tenantId = merchant.zr_tenant_id;
        const webhookUrl = `https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=${merchant.id}`;

        console.log(`Diagnostic for Merchant: ${merchant.id}`);
        console.log(`Tenant ID: ${tenantId}`);
        console.log(`Key Prefix: ${apiToken ? apiToken.substring(0, 5) : 'NONE'}...`);

        const probes = [
            { method: 'GET', url: 'https://api.zrexpress.app/api/v1/users/profile' },
            { method: 'GET', url: 'https://api.zrexpress.app/api/v1/webhooks/endpoints' },
            { method: 'GET', url: 'https://api.zrexpress.app/api/v1/Suppliers/balance' },
            { method: 'POST', url: 'https://api.zrexpress.app/api/v1/webhooks/endpoints', body: { url: webhookUrl, eventTypes: ['parcel.state.updated'] } }
        ];

        for (const probe of probes) {
            console.log(`\n--- [${probe.method}] ${probe.url} ---`);
            const headers = {
                'accept': 'application/json',
                'Content-Type': 'application/json',
                'X-Tenant': tenantId,
                'X-Api-Key': apiToken,
                'Authorization': `Bearer ${apiToken}`
            };

            try {
                const response = await fetch(probe.url, {
                    method: probe.method,
                    headers: headers,
                    body: probe.body ? JSON.stringify(probe.body) : undefined
                });
                const text = await response.text();
                console.log(`Status: ${response.status}`);
                console.log(`Response: ${text.substring(0, 500)}`);
            } catch (e) {
                console.error(`Fetch Error: ${e.message}`);
            }
        }

    } finally {
        client.release();
        await pool.end();
    }
}

runDiagnostic();
