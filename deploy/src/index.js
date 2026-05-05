const express = require('express');
const bodyParser = require('body-parser');
const { Telegraf } = require('telegraf');
const { Pool } = require('pg');
const crypto = require('crypto'); // For generating random keys

require('dotenv').config();

// --- CONFIG ---
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;

const app = express();
const port = 3000;

// Initialize Postgres Connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Initialize Telegram Bot
// Check if token exists to avoid crash locally if not set
if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.error("❌ TELEGRAM_BOT_TOKEN is missing!");
    process.exit(1);
}
const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

app.use(bodyParser.json());

// --- DATABASE INIT ---
async function initDB() {
    const client = await pool.connect();
    try {
        await client.query(`
      CREATE TABLE IF NOT EXISTS activation_keys (
        key TEXT PRIMARY KEY,
        is_used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS merchants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        telegram_chat_id BIGINT UNIQUE NOT NULL,
        is_active BOOLEAN DEFAULT FALSE,
        zr_api_key TEXT,
        zr_tenant_id TEXT,
        step TEXT DEFAULT 'idle',
        created_at TIMESTAMP DEFAULT NOW()
      );
      ALTER TABLE merchants ADD COLUMN IF NOT EXISTS zr_tenant_id TEXT;
    `);
        await client.query(`
      INSERT INTO activation_keys (key) VALUES ('ZR-START') ON CONFLICT DO NOTHING;
    `);
        console.log("Database initialized successfully");
    } catch (err) {
        console.error("Error initializing database", err);
    } finally {
        client.release();
    }
}
initDB();

// --- ADMIN COMMANDS ---
bot.command('generate_key', async (ctx) => {
    // Security Check: Only allow Admin
    if (String(ctx.from.id) !== String(ADMIN_CHAT_ID)) {
        return ctx.reply("⛔ You are not authorized to use this command.");
    }

    const newKey = `ZR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    // Example: ZR-A1B2C3

    const client = await pool.connect();
    try {
        await client.query('INSERT INTO activation_keys (key) VALUES ($1)', [newKey]);
        ctx.reply(`✅ New Activation Key Generated:\n\n<code>${newKey}</code>\n\nGive this to your customer to activate the bot.`, { parse_mode: 'HTML' });
        console.log(`[Admin] Generated key ${newKey} for user ${ctx.from.id}`);
    } catch (e) {
        console.error("Failed to generate key", e);
        ctx.reply("❌ Error generating key.");
    } finally {
        client.release();
    }
});

// --- TELEGRAM BOT LOGIC ---
// Middleware to log incoming messages
bot.use(async (ctx, next) => {
    // console.log(`[Bot] Update:`, JSON.stringify(ctx.update, null, 2));
    await next();
});

const startMessage = `
👋 **Welcome to ZR Express Bot!**

To get started, please authorize your account:
1.  Go to [ZR Express Authentication Guide](https://docs.zrexpress.app/docs/authentication.md).
2.  Copy your credentials JSON (it looks like \`{ "secretKey": "...", "tenantId": "..." }\`).
3.  **Paste the entire JSON here.**

I will automatically configure everything for you! 🚀
`;

bot.start(async (ctx) => {
    try {
        await ctx.replyWithMediaGroup([
            {
                type: 'photo',
                media: { source: '/app/assets/zr_auth_step2.jpg' }, // Assuming step 2 is the popup
                caption: 'Step 1 & 2: Create Token & Copy JSON'
            },
            {
                type: 'photo',
                media: { source: '/app/assets/zr_auth_step1.jpg' } // Assuming step 1 is the button
            }
        ]);
    } catch (e) {
        console.error("Failed to send images:", e);
    }
    await ctx.replyWithMarkdown(startMessage);
});

bot.on('text', async (ctx) => {
    const text = ctx.message.text.trim();
    // Ignore commands starting with /
    if (text.startsWith('/')) return;

    const chatId = ctx.message.chat.id;
    const client = await pool.connect();

    try {
        // 1. Try to parse as JSON credentials
        if (text.startsWith('{') && text.endsWith('}')) {
            try {
                const data = JSON.parse(text);
                if (data.secretKey && data.tenantId) {
                    await ctx.reply("Credentials JSON detected! 🕵️‍♂️ Configuring your webhook...");

                    const apiKey = data.secretKey;
                    const tenantId = data.tenantId;

                    let merchant;
                    const resExisting = await client.query('SELECT * FROM merchants WHERE telegram_chat_id = $1', [chatId]);

                    if (resExisting.rows.length > 0) {
                        const existingMerchant = resExisting.rows[0];
                        const resUpdated = await client.query(
                            'UPDATE merchants SET zr_api_key = $1, zr_tenant_id = $2, step = $3 WHERE id = $4 RETURNING *',
                            [apiKey, tenantId, 'idle', existingMerchant.id]
                        );
                        merchant = resUpdated.rows[0];
                    } else {
                        const resCreated = await client.query(
                            'INSERT INTO merchants (telegram_chat_id, zr_api_key, zr_tenant_id, is_active, step) VALUES ($1, $2, $3, TRUE, $4) RETURNING *',
                            [chatId, apiKey, tenantId, 'idle']
                        );
                        merchant = resCreated.rows[0];
                    }

                    // Register Webhook
                    const webhookUrl = `https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=${merchant.id}`;
                    await ctx.reply(`Trying to register HTTPS webhook... ⏳\nURL: ${webhookUrl}`);

                    try {
                        const result = await registerWebhookWithRetry(apiKey, tenantId, merchant.id, webhookUrl);

                        await ctx.reply(`✅ **Success!**\n\nYour webhook is active.\nAuthentication Scheme Used: ${result.scheme}\nTracking updates will appear here automatically.`);
                        return; // Stop processing further
                    } catch (err) {
                        console.error("Webhook registration failed during JSON config:", err);
                        await ctx.reply(
                            `❌ **Automatic Webhook Registration Failed**\n\n` +
                            `Error Details: ${err.message}\n\n` +
                            `**Workaround:**\n` +
                            `1. Go to your ZR Express Dashboard\n` +
                            `2. Create a Webhook manually\n` +
                            `3. Use this URL: \`${webhookUrl}\`\n` +
                            `4. Select events: \`parcel.state.updated\``
                        );
                        return;
                    }
                }
            } catch (e) {
                console.warn("Failed to parse text as JSON, proceeding with normal flow:", e.message);
                // Not valid JSON or missing keys, ignore and proceed to normal flow
            }
        }

        // --- Existing flow for manual entry or other commands ---
        const resMerchant = await client.query('SELECT * FROM merchants WHERE telegram_chat_id = $1', [chatId]);
        const merchant = resMerchant.rows[0];

        if (!merchant) {
            const resKey = await client.query('SELECT * FROM activation_keys WHERE key = $1', [text]);

            if (resKey.rows.length === 0) {
                return ctx.reply("Invalid activation key. Please try again.");
            }

            if (resKey.rows[0].is_used && text !== 'ZR-START') {
                return ctx.reply("This key has already been used.");
            }

            await client.query('UPDATE activation_keys SET is_used = TRUE WHERE key = $1', [text]);
            await client.query('INSERT INTO merchants (telegram_chat_id, is_active, step) VALUES ($1, TRUE, $2)', [chatId, 'waiting_for_api_key']);

            return ctx.reply("Activation successful! 🚀 Please enter your **ZR Express API Key** (or Secret Key).");
        }

        if (merchant.step === 'waiting_for_api_key') {
            const apiToken = text;
            await client.query('UPDATE merchants SET zr_api_key = $1, step = $2 WHERE id = $3', [apiToken, 'waiting_for_tenant_id', merchant.id]);
            return ctx.reply("Got it! 🔑\n\nNow, please enter your **Tenant ID**.\n(If you don't use one, just type 'no').");
        }

        if (merchant.step === 'waiting_for_tenant_id') {
            let tenantId = text;
            if (text.toLowerCase() === 'no' || text.toLowerCase() === 'none') {
                tenantId = null;
            }

            // Update Merchant
            await client.query('UPDATE merchants SET zr_tenant_id = $1 WHERE id = $2', [tenantId, merchant.id]);
            const apiToken = merchant.zr_api_key;
            // Use VPS default hostname
            const webhookUrl = `https://srv1114522.hstgr.cloud/zr-webhook?merchant_id=${merchant.id}`;

            ctx.reply(`Trying to register HTTPS webhook... ⏳\nURL: ${webhookUrl}`);

            try {
                const result = await registerWebhookWithRetry(apiToken, tenantId, merchant.id, webhookUrl);

                await client.query('UPDATE merchants SET step = $1 WHERE id = $2', ['idle', merchant.id]);
                return ctx.reply(`✅ Connected to ZR Express!\n\nAuthentication Scheme Used: ${result.scheme}\nWebhook registered successfully.`);

            } catch (err) {
                console.error("Webhook registration failed:", err);

                await client.query('UPDATE merchants SET step = $1 WHERE id = $2', ['idle', merchant.id]);

                return ctx.reply(
                    `⚠️ **Automatic Registration Failed**\n\n` +
                    `Error Details: ${err.message}\n\n` +
                    `**Workaround:**\n` +
                    `1. Go to your ZR Express Dashboard\n` +
                    `2. Create a Webhook manually\n` +
                    `3. Use this URL: \`${webhookUrl}\`\n` +
                    `4. Select events: \`parcel.state.updated\``
                );
            }
        }

    } catch (e) {
        console.error(e);
        ctx.reply("An error occurred. Please try again.");
    } finally {
        client.release();
    }
});

// --- EMOJI MAP (Ported from Edge Function) ---
const STATUS_EMOJIS = {
    "Créé": "🆕",
    "Expédié": "📦",
    "Ramassé": "🚚",
    "En voyage": "🚚",
    "Au centre": "🏢",
    "En livraison": "🛵",
    "Livré": "✅",
    "Recouvert": "💰",
    "Annulé": "⚠️",
    "Echoué": "❌",
    "Retourné": "↩️",
    "En attente": "⏳",
    "Reporté": "📅",
    "Refusé": "🚫",
    "Confirmé au bureau": "🏪",
    "confirme_au_bureau": "🏪",
    "A préparer": "📝",
    "a_preparer": "📝"
};

const getEmojiForStatus = (status) => {
    if (STATUS_EMOJIS[status]) return STATUS_EMOJIS[status];
    const lower = status.toLowerCase();
    if (lower.includes("livré")) return "✅";
    if (lower.includes("retour")) return "↩️";
    if (lower.includes("annul")) return "⚠️";
    if (lower.includes("refus")) return "🚫";
    if (lower.includes("recouvert")) return "💰";
    return "🔔";
};

// --- WEBHOOK LOGIC (SaaS Port - Payload Only) ---
app.post('/zr-webhook', async (req, res) => {
    const merchantId = req.query.merchant_id;
    const payload = req.body;

    console.log(`[DEBUG] Webhook Request: ${merchantId}`);
    console.log(`[DEBUG] Headers: ${JSON.stringify(req.headers)}`);
    console.log(`[DEBUG] Body: ${JSON.stringify(req.body)}`);
    if (!merchantId) return res.status(400).send('Missing merchant_id');

    const client = await pool.connect();
    console.log(`[DEBUG] DB Connected`);
    try {
        const resMerchant = await client.query('SELECT * FROM merchants WHERE id = $1', [merchantId]);
        console.log(`[DEBUG] Query Done, Rows: ${resMerchant.rows.length}`);
        const merchant = resMerchant.rows[0];

        if (!merchant) {
            console.log(`[DEBUG] Merchant not found`);
            return res.status(404).send('Merchant not found');
        }

        // Robust Payload Parsing (PascalCase or camelCase)
        const data = payload.Data || payload.data || payload;

        // 1. Extract Tracking Number
        const trackingNumber = data.TrackingNumber || data.trackingNumber || data.Code || data.code || data.tracking_number;

        if (!trackingNumber) {
            console.warn("Webhook missing Tracking Number in data:", JSON.stringify(data));
            // Just return 200 to avoid retries if it's malformed
            return res.sendStatus(200);
        }

        // 2. Extract Status
        const statusObj = data.State || data.state || {};
        const statusName = statusObj.Description || statusObj.description || statusObj.Name || statusObj.name || "Inconnu";

        // 3. Extract Situation
        const rawSit = data.Situation || data.situation || data.last_situation || data.motif || statusObj.situation;
        let situationDescription = "";
        if (rawSit) {
            situationDescription = rawSit.Name || rawSit.name || rawSit.Description || rawSit.description || (typeof rawSit === 'string' ? rawSit : "");
        }

        // 4. Extract Customer Data (Payload Only for SaaS)
        const customerObj = data.Customer || data.customer || {};
        const addressObj = data.DeliveryAddress || data.deliveryAddress || {};
        const delTypeObj = data.DeliveryType || data.deliveryType || {};
        const phoneSubObj = customerObj.Phone || customerObj.phone || {};

        const customerName = customerObj.Name || customerObj.name || "Client Inconnu";
        const customerPhone = phoneSubObj.Number1 || phoneSubObj.number1 || "N/A";

        const wilaya = addressObj.City || addressObj.city || "Wilaya Inconnue";
        const commune = addressObj.District || addressObj.district || "Commune Inconnue";
        const street = addressObj.Street || addressObj.street || "";
        const hubName = addressObj.HubName || addressObj.hubName || "";

        const total = data.Amount || data.amount || "N/A";
        const emoji = getEmojiForStatus(statusName);
        const fullAddress = [street, commune, wilaya].filter(Boolean).join(", ");

        const typeStr = delTypeObj.Name || delTypeObj.name || (typeof delTypeObj === 'string' ? delTypeObj : "Standard");
        const productsInfo = data.ProductsDescription || data.productsDescription || "";

        // 5. Build Message
        let message = `${emoji} <b>Statut: ${statusName}</b>\n\n`;
        message += `👤 <b>Client:</b> ${customerName}\n`;
        message += `📱 <b>Tél:</b> ${customerPhone}\n`;
        message += `📍 <b>Lieu:</b> ${fullAddress || "Non spécifié"}\n`;

        if (hubName && (typeStr.toLowerCase().includes('relai') || typeStr.toLowerCase().includes('point') || typeStr.toLowerCase().includes('pickup') || typeStr.toLowerCase().includes('sd'))) {
            message += `🏪 <b>Point Relais:</b> ${hubName}\n`;
        }

        message += `📦 <b>Tracking:</b> <code>${trackingNumber}</code>\n`;
        message += `🚚 <b>Type:</b> ${typeStr}\n`;
        message += `💰 <b>Total:</b> ${total} DA\n`;

        if (productsInfo) {
            const cleanProducts = productsInfo.replace(/\s?\|\s?/g, '\n  • ').replace(/^/, '  • ');
            message += `\n🛍️ <b>Produits:</b>\n${cleanProducts}\n`;
        }

        if (situationDescription) {
            message += `\n⚠️ <b>Situation:</b> ${situationDescription}`;
        }

        const isRet = data.IsReturn || data.isReturn;
        if (isRet) message += `\n↩️ <b>Retour:</b> Oui`;

        // 6. Conditional Notification Logic
        const lowerStatus = statusName.toLowerCase();
        const lowerSituation = situationDescription ? situationDescription.toLowerCase() : "";

        // --- 1. IGNORE LISTS (Noise Reduction) ---
        const IGNORED_STATUSES = [
            "dispatch",
            "confirmé au bureau",
            "confirme au bureau",
            "en attente"
        ];

        const IGNORED_SITUATIONS = [
            "appel téléphonique",
            "en attente de client",
            "tentative echouée", // often noise if followed by another update
            "retour" // User requested to ignore situations with "retour" (likely intermediate return steps)
        ];

        // Check if we should IGNORE this update
        const isIgnoredStatus = IGNORED_STATUSES.some(k => lowerStatus.includes(k));
        const isIgnoredSituation = IGNORED_SITUATIONS.some(k => lowerSituation.includes(k));

        if (isIgnoredStatus || isIgnoredSituation) {
            console.log(`[Bot] Notification Skipped (Explicit Ignore): ${trackingNumber} -> Status: ${statusName}, Sit: ${situationDescription}`);
            return res.sendStatus(200);
        }

        // --- 2. CRITICAL LISTS (Force Notification) ---
        const CRITICAL_KEYWORDS = [
            "créé", "created",
            "ramassé", "picked up",
            "livré", "delivered",
            "retourné", // specific status, distinct from generic "retour" situation
            "annul", "cancel",
            "echoué", "failed",
            "refus", "refused",
            "recouvert", "collected",
            "a préparer", "to prepare"
        ];

        const isCritical = CRITICAL_KEYWORDS.some(k => lowerStatus.includes(k));
        const hasSituation = situationDescription && situationDescription.trim() !== '';
        // Only count return update if it's NOT in the ignore list (handled above)
        const isReturnUpdate = (data.IsReturn === true || data.isReturn === true);

        // Notify if:
        // 1. It's a critical status
        // 2. OR there is a Situation (that wasn't ignored)
        // 3. OR it's a Return update
        const shouldNotify = isCritical || hasSituation || isReturnUpdate;

        if (shouldNotify) {
            await bot.telegram.sendMessage(merchant.telegram_chat_id, message, { parse_mode: 'HTML', disable_web_page_preview: true });
            console.log(`[Bot] Notification Sent for ${trackingNumber} (Status: ${statusName}, Sit: ${situationDescription})`);
        } else {
            console.log(`[Bot] Notification Skipped (Noise Reduction): ${trackingNumber} -> ${statusName}`);
        }

        res.sendStatus(200);

    } catch (e) {
        console.error("Failed to process webhook", e);
        res.sendStatus(500);
    } finally {
        client.release();
    }
});

// --- HELPER: ROBUST WEBHOOK REGISTRATION ---
async function registerWebhookWithRetry(apiToken, tenantId, merchantId, webhookUrl) {
    const BASE_URL = 'https://api.zrexpress.app/api/v1/webhooks/endpoints';

    // Auth headers verified to work
    const headers = {
        'accept': 'application/json',
        'Content-Type': 'application/json',
        'X-Api-Key': apiToken
    };
    if (tenantId) headers['X-Tenant'] = tenantId;

    console.log(`[Webhook] Starting Registration for Merchant ${merchantId}`);

    try {
        // 1. Check existing endpoints
        console.log(`[Webhook] Checking existing endpoints...`);
        const listRes = await fetch(BASE_URL, { method: 'GET', headers });

        if (listRes.ok) {
            const existing = await listRes.json();
            // detailed logging to debug structure
            console.log(`[Webhook] List content: ${JSON.stringify(existing).substring(0, 200)}...`);

            // Handle { endpoints: [...] } or { data: [...] } or [...]
            const items = existing.endpoints || existing.data || (Array.isArray(existing) ? existing : []);
            console.log(`[Webhook] Found ${items.length} endpoints`);

            if (items.length >= 5) {
                console.log(`[Webhook] Limit reached. Cleaning up...`);
                // Sort by creation or just take the first ones
                // In the manual test, we saw IDs like ep_39Jggp...
                for (const ep of items) {
                    // Delete if it matches our URL OR if we simply need space (delete oldest/first)
                    // Safest is to delete those matching our domain first, then any if needed
                    if (ep.url && ep.url.includes('hstgr.cloud') || items.length >= 5) {
                        console.log(`[Webhook] Deleting endpoint: ${ep.id} (${ep.url})`);
                        await fetch(`${BASE_URL}/${ep.id}`, { method: 'DELETE', headers });
                        // Add small delay
                        await new Promise(r => setTimeout(r, 500));
                    }
                }
            }
        } else {
            console.warn(`[Webhook] Failed to list endpoints: ${listRes.status}`);
        }

        // 2. Register new endpoint
        const body = {
            url: webhookUrl,
            description: `Telegram Bot (${merchantId})`,
            eventTypes: ['parcel.state.updated', 'parcel.state.situation.created', 'parcel.isReturn.updated']
        };

        console.log(`[Webhook] Registering new endpoint: ${webhookUrl}`);
        const response = await fetch(BASE_URL, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(body)
        });

        const txt = await response.text();
        if (response.ok || response.status === 409) {
            console.log(`[Webhook-Success] Registered! Status: ${response.status}`);
            return { success: true };
        }

        throw new Error(`API Error (${response.status}): ${txt}`);

    } catch (e) {
        console.error(`[Webhook-Error] ${e.message}`);
        throw e;
    }
}


app.get('/health', (req, res) => res.send('OK'));

app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});

// Start Telegram Bot (Long Polling)
bot.launch().then(() => {
    console.log("Telegram Bot started (Long Polling)");
}).catch((err) => {
    console.error("Failed to launch bot", err);
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
