import { sendOrderToZR } from './services/orderService.js';
import fs from 'fs';

// Mock an order with a stop desk
const mockOrder = {
    id: 'ORD-TEST-123',
    customerName: 'Test User',
    customerPhone: '0555555555',
    customerCity: 'Alger',
    customerState: '16 - Alger', // To ensure territory ID matches
    deliveryType: 'pickup-point',
    stopDeskName: 'Alger Centre',
    hubId: '1ee1bdf2-706f-6ab2-ae18-0a58a9fe811b', // Real UUID from ZR Algiers
    items: [{ id: '1', name: 'Perfume', quantity: 1, price: 1000 }],
    total: 1000,
    date: new Date().toISOString(),
    status: 'confirmé'
};

async function test() {
    try {
        console.log('Sending mock order...');
        // The sendOrderToZR calls zrExpressService's shipOrderToZR
        const result = await sendOrderToZR(mockOrder as any, 'pickup-point', '1ee1bdf2-706f-6ab2-ae18-0a58a9fe811b');
        console.log('Success:', result);
    } catch (err: unknown) {
        if (err instanceof Error) {
            console.error('Error:', err.message);
        } else {
            console.error('Error:', err);
        }
    }
}

test();
