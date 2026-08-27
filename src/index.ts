/**
 * Multi-Tenant LoRA Platform
 * 
 * Demonstrates how different customers can use different LoRA adapters
 * while sharing the same base model (Mistral-7B).
 * 
 * Routing: Subdomain-based (legal.xxx.workers.dev, health.xxx.workers.dev)
 */

export interface Env {
	AI: Ai;
	DB: D1Database;
}

interface Adapter {
	id: string;
	name: string;
	finetune_id: string;
	description: string;
	domain: string;
	system_prompt: string;
}

interface Customer {
	id: string;
	subdomain: string;
	name: string;
	adapter_id: string;
	api_key: string;
	is_active: number;
}

// Generate HTML for the chat UI
function getHTML(customer: Customer, adapter: Adapter, allCustomers: Customer[]): string {
	// Use query params for tenant switching (subdomains require custom domain setup)
	const tenantLinks = allCustomers.map(c => 
		`<a href="/?tenant=${c.subdomain}" ${c.subdomain === customer.subdomain ? 'class="active"' : ''}>${c.name}</a>`
	).join('');

	return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${adapter.name} | ${customer.name}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            min-height: 100vh;
            color: #e0e0e0;
        }
        .container { max-width: 900px; margin: 0 auto; padding: 2rem; }
        header { text-align: center; margin-bottom: 2rem; }
        h1 {
            font-size: 2rem;
            background: linear-gradient(90deg, #00d4ff, #7c3aed);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        .subtitle { color: #888; margin-top: 0.5rem; }
        .badges { margin-top: 1rem; }
        .badge {
            display: inline-block;
            padding: 0.25rem 0.75rem;
            border-radius: 1rem;
            font-size: 0.75rem;
            margin: 0.25rem;
        }
        .badge-domain { background: #7c3aed; color: white; }
        .badge-customer { background: #00d4ff; color: black; }
        .badge-adapter { background: #10b981; color: white; }
        .chat-container {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 1rem;
            border: 1px solid rgba(255, 255, 255, 0.1);
            overflow: hidden;
        }
        .messages { height: 400px; overflow-y: auto; padding: 1.5rem; }
        .message {
            margin-bottom: 1rem;
            padding: 1rem;
            border-radius: 0.75rem;
            max-width: 85%;
        }
        .message.user { background: #7c3aed; margin-left: auto; }
        .message.assistant { background: rgba(255, 255, 255, 0.1); }
        .message-label { font-size: 0.75rem; color: rgba(255, 255, 255, 0.6); margin-bottom: 0.25rem; }
        .input-area {
            display: flex;
            gap: 0.75rem;
            padding: 1rem;
            background: rgba(0, 0, 0, 0.2);
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        textarea {
            flex: 1;
            padding: 0.75rem 1rem;
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 0.5rem;
            background: rgba(255, 255, 255, 0.05);
            color: white;
            font-size: 1rem;
            resize: none;
            font-family: inherit;
        }
        textarea:focus { outline: none; border-color: #7c3aed; }
        button {
            padding: 0.75rem 1.5rem;
            background: linear-gradient(90deg, #00d4ff, #7c3aed);
            border: none;
            border-radius: 0.5rem;
            color: white;
            font-weight: 600;
            cursor: pointer;
        }
        button:disabled { opacity: 0.5; cursor: not-allowed; }
        .loading {
            display: inline-block;
            width: 20px;
            height: 20px;
            border: 2px solid rgba(255, 255, 255, 0.3);
            border-radius: 50%;
            border-top-color: white;
            animation: spin 1s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .info-box {
            background: rgba(124, 58, 237, 0.1);
            border: 1px solid rgba(124, 58, 237, 0.3);
            border-radius: 0.5rem;
            padding: 1rem;
            margin-bottom: 1.5rem;
            font-size: 0.9rem;
        }
        .tenant-switcher {
            background: rgba(0,0,0,0.5);
            padding: 1rem;
            border-radius: 0.5rem;
            margin-bottom: 1.5rem;
        }
        .tenant-switcher h3 {
            font-size: 0.9rem;
            color: #888;
            margin-bottom: 0.75rem;
        }
        .tenant-switcher a {
            display: inline-block;
            padding: 0.5rem 1rem;
            margin: 0.25rem;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 0.5rem;
            color: #ccc;
            text-decoration: none;
            font-size: 0.85rem;
            transition: all 0.2s;
        }
        .tenant-switcher a:hover { background: rgba(124, 58, 237, 0.3); }
        .tenant-switcher a.active { 
            background: #7c3aed; 
            color: white;
        }
        .architecture {
            background: rgba(0,0,0,0.3);
            border-radius: 0.5rem;
            padding: 1rem;
            margin-top: 1.5rem;
            font-family: monospace;
            font-size: 0.8rem;
            white-space: pre;
            overflow-x: auto;
        }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <h1>${adapter.name}</h1>
            <p class="subtitle">Multi-Tenant LoRA Platform</p>
            <div class="badges">
                <span class="badge badge-customer">${customer.name}</span>
                <span class="badge badge-domain">${adapter.domain.toUpperCase()}</span>
                <span class="badge badge-adapter">LoRA: ${adapter.finetune_id.slice(0, 8)}...</span>
            </div>
        </header>

        <div class="tenant-switcher">
            <h3>Switch Tenant (Different LoRA per subdomain):</h3>
            ${tenantLinks}
        </div>

        <div class="info-box">
            <strong>How it works:</strong> Each subdomain routes to a different customer, 
            who has a specific LoRA adapter assigned. The base model (Mistral-7B) is shared 
            across all tenants - only the adapter changes per request.
            <br><br>
            <strong>Current:</strong> ${customer.name} → ${adapter.name} (${adapter.finetune_id.slice(0, 8)}...)
        </div>

        <div class="chat-container">
            <div class="messages" id="messages">
                <div class="message assistant">
                    <div class="message-label">${adapter.name}</div>
                    <div>Hello! I'm the ${adapter.domain} assistant for <strong>${customer.name}</strong>. 
                    I'm powered by Mistral-7B with a specialized ${adapter.domain} LoRA adapter. How can I help you today?</div>
                </div>
            </div>
            <div class="input-area">
                <textarea id="input" placeholder="Ask a ${adapter.domain} question..." rows="2"></textarea>
                <button id="send">Send</button>
            </div>
        </div>

        <div class="architecture">
┌─────────────────────────────────────────────────────────────┐
│                    Request Flow                              │
├─────────────────────────────────────────────────────────────┤
│  1. Request: ${customer.subdomain}.xxx.workers.dev                         │
│  2. Extract subdomain: "${customer.subdomain}"                              │
│  3. Query D1: SELECT adapter FROM customers WHERE subdomain │
│  4. Get LoRA ID: ${adapter.finetune_id.slice(0, 20)}...        │
│  5. Call AI: env.AI.run(model, { lora: adapter_id })        │
│  6. Return specialized response                              │
└─────────────────────────────────────────────────────────────┘
        </div>
    </div>

    <script>
        const messagesEl = document.getElementById('messages');
        const inputEl = document.getElementById('input');
        const sendBtn = document.getElementById('send');

        function addMessage(content, role) {
            const div = document.createElement('div');
            div.className = 'message ' + role;
            const label = role === 'user' ? 'You' : '${adapter.name}';
            div.innerHTML = '<div class="message-label">' + label + '</div><div>' + content + '</div>';
            messagesEl.appendChild(div);
            messagesEl.scrollTop = messagesEl.scrollHeight;
            return div;
        }

        async function sendMessage() {
            const text = inputEl.value.trim();
            if (!text) return;

            inputEl.value = '';
            sendBtn.disabled = true;
            sendBtn.innerHTML = '<span class="loading"></span>';

            addMessage(text, 'user');
            const responseDiv = addMessage('Thinking...', 'assistant');

            try {
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: text })
                });

                const data = await response.json();
                responseDiv.querySelector('div:last-child').textContent = data.response || data.error;
            } catch (error) {
                responseDiv.querySelector('div:last-child').textContent = 'Error: ' + error.message;
            }

            sendBtn.disabled = false;
            sendBtn.textContent = 'Send';
        }

        sendBtn.addEventListener('click', sendMessage);
        inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    </script>
</body>
</html>`;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);

		// Extract subdomain from hostname or query param
		// e.g., legal.multi-tenant-lora.addresstilak.workers.dev -> "legal"
		const hostname = url.hostname;
		const parts = hostname.split('.');
		
		// Priority: 1) Query param for testing, 2) Subdomain, 3) Default
		let subdomain = 'legal'; // default
		
		if (url.searchParams.has('tenant')) {
			// Allow ?tenant=xxx for testing
			subdomain = url.searchParams.get('tenant') || 'legal';
		} else if (parts.length >= 5 && parts[parts.length - 1] === 'dev') {
			// For workers.dev: subdomain.worker-name.account.workers.dev (5 parts)
			subdomain = parts[0];
		}

		// Look up customer by subdomain
		const customer = await env.DB.prepare(
			'SELECT * FROM customers WHERE subdomain = ? AND is_active = 1'
		).bind(subdomain).first<Customer>();

		if (!customer) {
			// Return helpful error with available tenants
			const allCustomers = await env.DB.prepare(
				'SELECT subdomain, name FROM customers WHERE is_active = 1'
			).all<{ subdomain: string; name: string }>();

			return new Response(JSON.stringify({
				error: 'Customer not found',
				subdomain: subdomain,
				available_tenants: allCustomers.results?.map(c => ({
					subdomain: c.subdomain,
					name: c.name,
					url: `https://${c.subdomain}.multi-tenant-lora.addresstilak.workers.dev`
				})),
				hint: 'Use ?tenant=legal or ?tenant=health for testing, or access via subdomain'
			}, null, 2), {
				status: 404,
				headers: { 'Content-Type': 'application/json' }
			});
		}

		// Get the adapter for this customer
		const adapter = await env.DB.prepare(
			'SELECT * FROM adapters WHERE id = ?'
		).bind(customer.adapter_id).first<Adapter>();

		if (!adapter) {
			return Response.json({ error: 'Adapter not found for customer' }, { status: 404 });
		}

		// Get all customers for the tenant switcher
		const allCustomers = await env.DB.prepare(
			'SELECT * FROM customers WHERE is_active = 1'
		).all<Customer>();

		// Serve the web UI
		if (url.pathname === '/' || url.pathname === '') {
			return new Response(getHTML(customer, adapter, allCustomers.results || []), {
				headers: { 'Content-Type': 'text/html' },
			});
		}

		// Handle chat API
		if (url.pathname === '/api/chat' && request.method === 'POST') {
			try {
				const body = await request.json() as { message: string };
				const { message } = body;

				if (!message) {
					return Response.json({ error: 'Message is required' }, { status: 400 });
				}

				const messages = [
					{ role: 'system', content: adapter.system_prompt },
					{ role: 'user', content: message },
				];

				// Call AI with customer's specific LoRA adapter
				const response = await env.AI.run(
					'@cf/mistral/mistral-7b-instruct-v0.2-lora',
					{
						messages,
						lora: adapter.finetune_id,
						raw: true,
						max_tokens: 512,
						temperature: 0.7,
					}
				);

				// Log usage
				ctx.waitUntil(
					env.DB.prepare(
						'INSERT INTO usage_logs (customer_id, adapter_id, tokens_used) VALUES (?, ?, ?)'
					).bind(customer.id, adapter.id, 512).run()
				);

				return Response.json({
					response: (response as { response: string }).response,
					meta: {
						customer: customer.name,
						adapter: adapter.name,
						domain: adapter.domain,
						finetune_id: adapter.finetune_id,
					}
				});
			} catch (error) {
				console.error('AI Error:', error);
				return Response.json(
					{ error: error instanceof Error ? error.message : 'Failed to generate response' },
					{ status: 500 }
				);
			}
		}

		// Admin API: List customers
		if (url.pathname === '/api/admin/customers') {
			const customers = await env.DB.prepare(`
				SELECT c.*, a.name as adapter_name, a.domain 
				FROM customers c 
				JOIN adapters a ON c.adapter_id = a.id
			`).all();
			return Response.json(customers.results);
		}

		// Admin API: List adapters
		if (url.pathname === '/api/admin/adapters') {
			const adapters = await env.DB.prepare('SELECT * FROM adapters').all();
			return Response.json(adapters.results);
		}

		// Admin API: Usage stats
		if (url.pathname === '/api/admin/usage') {
			const usage = await env.DB.prepare(`
				SELECT 
					c.name as customer_name,
					a.name as adapter_name,
					COUNT(*) as request_count,
					SUM(tokens_used) as total_tokens
				FROM usage_logs ul
				JOIN customers c ON ul.customer_id = c.id
				JOIN adapters a ON ul.adapter_id = a.id
				GROUP BY c.id, a.id
			`).all();
			return Response.json(usage.results);
		}

		// Health check
		if (url.pathname === '/health') {
			return Response.json({ 
				status: 'ok',
				customer: customer.name,
				adapter: adapter.name
			});
		}

		return new Response('Not Found', { status: 404 });
	},
} satisfies ExportedHandler<Env>;
