import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
const key = env.match(/VITE_ZR_EXPRESS_API_KEY=(.*)/)?.[1]?.trim();
const tenantId = env.match(/VITE_ZR_EXPRESS_TENANT_ID=(.*)/)?.[1]?.trim();
if (!key || !tenantId) { console.log('no key or tenantId'); process.exit(1); }

async function testZR(deliveryTypeEnum) {
    const body = {
        customer: { customerId: '123', name: 'Test', phone: { number1: '0555555555' } },
        deliveryAddress: { cityTerritoryId: 'd134c182-7dac-4655-9d9b-bbdb62aa2ec4', districtTerritoryId: '6616ee32-c281-4e7e-954a-ec295e97b888' },
        orderedProducts: [{ productId: '1', productName: 'p', productSku: '1', unitPrice: 1, quantity: 1, stockType: 'local' }],
        deliveryType: deliveryTypeEnum,
        amount: 100,
        description: 'test',
        stopDeskId: '1ee1bdf2-706f-6ab2-ae18-0a58a9fe811b' // Example Alger Hub
    };

    console.log(`Testing deliveryType: ${deliveryTypeEnum}`);
    const r = await fetch('https://api.zrexpress.app/api/v1/Parcels', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': key,
            'X-Tenant': tenantId
        },
        body: JSON.stringify(body)
    });
    const text = await r.text();
    console.log('Status:', r.status);
    console.log('Response:', text);
    return text;
}

async function run() {
    await testZR('pickup-point'); // String we are sending now
    await testZR('PickupPoint'); // C# Pascal case String
    await testZR(1); // C# Enum int 1 ?
    await testZR(2); // C# Enum int 2 ?
}

run();
