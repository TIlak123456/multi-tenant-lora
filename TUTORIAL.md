# Multi-Tenant LoRA Platform on Cloudflare

## Building a SaaS AI Platform with Shared Models and Per-Customer Adapters


**Date:** August 2026  
**Live Demo:** https://multi-tenant-lora.addresstilak.workers.dev

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Use Cases](#use-cases)
3. [Quick Start - Run the Project](#quick-start---run-the-project)
4. [Architecture Overview](#architecture-overview)
5. [Where Adapters Are Stored](#where-adapters-are-stored)
6. [How D1 Enables Multi-Tenancy](#how-d1-enables-multi-tenancy)
7. [Same Model, Different Adapters](#same-model-different-adapters)
8. [Usage Tracking & Analytics](#usage-tracking--analytics)
9. [Step-by-Step Implementation](#step-by-step-implementation)
10. [API Reference](#api-reference)
11. [Production Considerations](#production-considerations)

---

## Executive Summary

This project demonstrates how to build a **multi-tenant AI SaaS platform** where:

- **One base model** (Mistral-7B) serves all customers
- **Different LoRA adapters** specialize the model per customer/domain
- **D1 database** manages customer → adapter routing
- **Usage tracking** enables per-customer billing

### Key Value Proposition

| Traditional Approach | Multi-Tenant LoRA |
|---------------------|-------------------|
| 1 model instance per customer | 1 shared model for all |
| $10,000+/month per customer | Pay-per-request |
| Weeks to onboard | Minutes to onboard |
| Separate infrastructure | Single Worker deployment |

### Use Cases

**Agencies - Different AI personas per client**

A marketing agency can deploy a single AI platform but give each client a uniquely trained assistant. Client A gets an AI that speaks in their brand voice and knows their product catalog. Client B gets a completely different persona trained on their industry jargon. One codebase, one deployment, unlimited client-specific experiences - and you can track usage per client for billing.

**Enterprises - Legal, HR, Finance assistants from one deployment**

Instead of procuring separate AI tools for each department, an enterprise deploys one Worker. The legal team gets an assistant trained on contract law and compliance. HR gets one fine-tuned on company policies and benefits. Finance gets one specialized in reporting and regulations. Same infrastructure, same security controls, different expertise per department - all managed centrally by IT.

**SaaS Platforms - Offer AI features without AI infrastructure**

A SaaS company can add AI capabilities to their product without building ML infrastructure. Each customer tier or vertical gets a specialized adapter. Free tier users get the base model, premium users get domain-specific adapters. Onboarding a new customer vertical is just uploading an adapter and adding a database row.

**Healthcare - Clinic-specific medical assistants**

Different healthcare providers can have assistants trained on their specific protocols, formularies, and patient communication styles. A pediatric clinic gets child-friendly language, a specialist practice gets deep domain knowledge, a general practice gets broad coverage - all from the same deployment with full HIPAA-compliant usage logging.

---

## Quick Start - Run the Project

### Prerequisites

- **Node.js** 18+ installed
- **Cloudflare account** with Workers Paid plan ($5/month)
- **Wrangler CLI** installed globally: `npm install -g wrangler`
- **GitHub CLI** (optional, for cloning): `brew install gh`

### Step 1: Clone the Repository

```bash
git clone https://github.com/TIlak123456/multi-tenant-lora.git
cd multi-tenant-lora
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Authenticate with Cloudflare

```bash
wrangler login
```

This opens a browser window to authenticate with your Cloudflare account.

### Step 4: Create D1 Database

```bash
npx wrangler d1 create lora-tenants
```

Copy the `database_id` from the output and update `wrangler.jsonc`:

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "lora-tenants",
      "database_id": "YOUR_DATABASE_ID_HERE"  // <-- Replace this
    }
  ]
}
```

### Step 5: Initialize the Database Schema

```bash
npx wrangler d1 execute lora-tenants --remote --file=./schema.sql
```

### Step 6: Download LoRA Adapters

The adapter weight files (`.safetensors`) are not included in the repo due to size. Download them:

```bash
# Create adapter directories
mkdir -p adapters/legal adapters/healthcare

# Download Legal adapter
cd adapters/legal
curl -L -o adapter_model.safetensors "https://huggingface.co/predibase/legal_summarization/resolve/main/adapter_model.safetensors"
curl -L -o adapter_config.json "https://huggingface.co/predibase/legal_summarization/resolve/main/adapter_config.json"

# Update adapter_config.json to target correct base model
# Edit base_model_name_or_path to: "mistralai/Mistral-7B-Instruct-v0.2"
# Add: "model_type": "mistral"

cd ../healthcare
curl -L -o adapter_model.safetensors "https://huggingface.co/d1wash/mistral-7b-healthcare-qlora/resolve/main/adapter_model.safetensors"
curl -L -o adapter_config.json "https://huggingface.co/d1wash/mistral-7b-healthcare-qlora/resolve/main/adapter_config.json"

cd ../..
```

### Step 7: Upload Adapters to Cloudflare

```bash
# Upload Legal adapter
npx wrangler ai finetune create "@cf/mistral/mistral-7b-instruct-v0.2-lora" "legal-lora" ./adapters/legal

# Upload Healthcare adapter
npx wrangler ai finetune create "@cf/mistral/mistral-7b-instruct-v0.2-lora" "healthcare-lora" ./adapters/healthcare

# List adapters to get finetune IDs
npx wrangler ai finetune list
```

### Step 8: Update Database with Finetune IDs

Update the `schema.sql` with your actual finetune IDs, then re-run:

```bash
# Or update directly via SQL
npx wrangler d1 execute lora-tenants --remote --command "UPDATE adapters SET finetune_id = 'YOUR_LEGAL_FINETUNE_ID' WHERE id = 'legal'"
npx wrangler d1 execute lora-tenants --remote --command "UPDATE adapters SET finetune_id = 'YOUR_HEALTHCARE_FINETUNE_ID' WHERE id = 'healthcare'"
```

### Step 9: Deploy

```bash
npm run deploy
```

### Step 10: Test Your Deployment

```bash
# Test the UI
open https://YOUR_WORKER_NAME.YOUR_SUBDOMAIN.workers.dev/?tenant=legal

# Test the API
curl -X POST "https://YOUR_WORKER_NAME.YOUR_SUBDOMAIN.workers.dev/api/chat?tenant=legal" \
  -H "Content-Type: application/json" \
  -d '{"message": "What is a tort?"}'

# Check usage stats
curl "https://YOUR_WORKER_NAME.YOUR_SUBDOMAIN.workers.dev/api/admin/usage?tenant=legal"
```

### Local Development

```bash
# Run locally with remote D1
npm run dev

# Access at http://localhost:8787/?tenant=legal
```

### Troubleshooting

| Issue | Solution |
|-------|----------|
| "Customer not found" | Check subdomain/tenant param matches database |
| "Adapter not found" | Verify finetune_id in D1 matches `wrangler ai finetune list` |
| LoRA inference fails | Ensure adapter_config.json has correct `base_model_name_or_path` |
| D1 errors | Run `wrangler d1 execute lora-tenants --remote --command "SELECT * FROM customers"` to debug |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              REQUEST FLOW                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   Customer A                Customer B                Customer C             │
│   (Acme Law Firm)          (MedCare Clinic)         (City Hospital)         │
│        │                        │                        │                   │
│        │ ?tenant=legal          │ ?tenant=health         │ ?tenant=hospital  │
│        │                        │                        │                   │
│        └────────────────────────┼────────────────────────┘                   │
│                                 │                                            │
│                                 ▼                                            │
│                    ┌─────────────────────────┐                               │
│                    │    Cloudflare Worker    │                               │
│                    │                         │                               │
│                    │  1. Extract tenant ID   │                               │
│                    │  2. Query D1 database   │◄────────┐                     │
│                    │  3. Get adapter config  │         │                     │
│                    │  4. Call AI + LoRA      │         │                     │
│                    │  5. Log usage           │         │                     │
│                    └───────────┬─────────────┘         │                     │
│                                │                       │                     │
│              ┌─────────────────┼─────────────────┐     │                     │
│              │                 │                 │     │                     │
│              ▼                 ▼                 ▼     │                     │
│    ┌─────────────────┐ ┌─────────────┐ ┌─────────────────┐                   │
│    │   Workers AI    │ │  Finetune   │ │  D1 Database    │                   │
│    │                 │ │  Storage    │ │                 │                   │
│    │  Mistral-7B     │ │             │ │  - customers    │                   │
│    │  (SHARED)       │ │ - legal     │ │  - adapters     │                   │
│    │                 │ │ - healthcare│ │  - usage_logs   │                   │
│    └─────────────────┘ └─────────────┘ └─────────────────┘                   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Where Adapters Are Stored

### The Two Storage Systems

LoRA adapters involve **two separate storage systems** that serve different purposes:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         STORAGE ARCHITECTURE                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────────────────────────┐    ┌─────────────────────────────────┐│
│   │      FINETUNE STORAGE           │    │         D1 DATABASE             ││
│   │   (Cloudflare Internal)         │    │      (Your Application)         ││
│   ├─────────────────────────────────┤    ├─────────────────────────────────┤│
│   │                                 │    │                                 ││
│   │  Stores: LoRA weight files      │    │  Stores: Metadata & routing     ││
│   │  - adapter_model.safetensors    │    │  - Customer → Adapter mapping   ││
│   │  - adapter_config.json          │    │  - System prompts               ││
│   │                                 │    │  - Usage logs                   ││
│   │  Access: CLI/API only           │    │  Access: Dashboard + SQL        ││
│   │  - wrangler ai finetune list    │    │  - Cloudflare D1 Console        ││
│   │  - No dashboard UI              │    │  - Full SQL support             ││
│   │                                 │    │                                 ││
│   │  Purpose: AI inference          │    │  Purpose: Business logic        ││
│   │  - Co-located with GPUs         │    │  - Multi-tenancy routing        ││
│   │  - Optimized for model loading  │    │  - Billing & analytics          ││
│   │                                 │    │                                 ││
│   └─────────────────────────────────┘    └─────────────────────────────────┘│
│                                                                              │
│                    THE LINK BETWEEN THEM                                     │
│                    ─────────────────────                                     │
│                                                                              │
│   D1 stores the finetune_id that references Finetune Storage:               │
│                                                                              │
│   adapters table:                                                            │
│   ┌────────────┬─────────────────────────────────────────┬─────────────┐    │
│   │ id         │ finetune_id                             │ domain      │    │
│   ├────────────┼─────────────────────────────────────────┼─────────────┤    │
│   │ legal      │ e31f0d7b-f53b-4fa9-ba86-73bffafaa216    │ legal       │    │
│   │ healthcare │ 73256f47-e92b-454b-a9b5-4ca789243a42    │ healthcare  │    │
│   └────────────┴─────────────────────────────────────────┴─────────────┘    │
│                          │                                                   │
│                          │ References                                        │
│                          ▼                                                   │
│   Finetune Storage:                                                          │
│   ┌─────────────────────────────────────────┬───────────────┐               │
│   │ finetune_id                             │ name          │               │
│   ├─────────────────────────────────────────┼───────────────┤               │
│   │ e31f0d7b-f53b-4fa9-ba86-73bffafaa216    │ legal-lora-v2 │               │
│   │ 73256f47-e92b-454b-a9b5-4ca789243a42    │ healthcare    │               │
│   └─────────────────────────────────────────┴───────────────┘               │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Uploading Adapters to Finetune Storage

```bash
# Upload a new LoRA adapter
wrangler ai finetune create "@cf/mistral/mistral-7b-instruct-v0.2-lora" "my-adapter" ./adapter-folder

# List all uploaded adapters
wrangler ai finetune list

# Output:
┌──────────────────────────────────────┬─────────────────┐
│ finetune_id                          │ name            │
├──────────────────────────────────────┼─────────────────┤
│ e31f0d7b-f53b-4fa9-ba86-73bffafaa216 │ legal-lora-v2   │
│ 73256f47-e92b-454b-a9b5-4ca789243a42 │ healthcare-lora │
└──────────────────────────────────────┴─────────────────┘
```

### Key Points About Finetune Storage

| Aspect | Details |
|--------|---------|
| **Location** | Cloudflare's internal AI infrastructure |
| **Access** | CLI (`wrangler ai finetune`) or REST API only |
| **Dashboard** | No UI - cannot browse in Cloudflare dashboard |
| **Not R2** | Separate from R2, KV, or any other storage |
| **Co-located** | Stored near GPU inference hardware for fast loading |
| **Limits** | 100 finetunes per account, 300MB max per adapter |

---

## How D1 Enables Multi-Tenancy

### The Problem D1 Solves

Finetune Storage only knows about adapters. It has **no concept of**:
- Customers
- Routing rules
- Who should use which adapter
- Usage tracking

**D1 bridges this gap** by storing the business logic layer.

### Database Schema

```sql
-- Adapters: Registry of all available LoRA adapters
CREATE TABLE adapters (
  id TEXT PRIMARY KEY,           -- Internal ID (e.g., 'legal')
  name TEXT NOT NULL,            -- Display name (e.g., 'Legal Assistant')
  finetune_id TEXT NOT NULL,     -- Links to Finetune Storage
  description TEXT,
  domain TEXT NOT NULL,          -- Category (legal, healthcare, etc.)
  system_prompt TEXT,            -- Default system prompt for this adapter
  created_at TEXT DEFAULT (datetime('now'))
);

-- Customers: Maps tenants to adapters
CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  subdomain TEXT NOT NULL UNIQUE, -- Routing key (e.g., 'legal', 'health')
  name TEXT NOT NULL,             -- Customer name (e.g., 'Acme Law Firm')
  adapter_id TEXT NOT NULL,       -- Which adapter this customer uses
  api_key TEXT NOT NULL UNIQUE,   -- For API authentication
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (adapter_id) REFERENCES adapters(id)
);

-- Usage Logs: Track all requests for billing/analytics
CREATE TABLE usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL,
  adapter_id TEXT NOT NULL,
  tokens_used INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (adapter_id) REFERENCES adapters(id)
);
```

### Current Data

**Adapters Table:**
| id | name | finetune_id | domain |
|----|------|-------------|--------|
| legal | Legal Assistant | e31f0d7b-f53b-... | legal |
| healthcare | Healthcare Assistant | 73256f47-e92b-... | healthcare |

**Customers Table:**
| subdomain | name | adapter_id |
|-----------|------|------------|
| legal | Acme Law Firm | legal |
| health | MedCare Clinic | healthcare |
| hospital | City General Hospital | healthcare |

Note: **MedCare Clinic** and **City General Hospital** share the same healthcare adapter - demonstrating multi-tenancy!

### Viewing D1 Data in Cloudflare Dashboard

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Navigate to **Workers & Pages** → **D1 SQL Database**
3. Click on **lora-tenants**
4. Use the **Console** tab to run SQL queries

```sql
-- View all customers with their adapters
SELECT c.name, c.subdomain, a.name as adapter, a.finetune_id
FROM customers c
JOIN adapters a ON c.adapter_id = a.id;
```

---

## Same Model, Different Adapters

### The Core Concept

```
                         ONE SHARED MODEL
                        ┌─────────────────┐
                        │   Mistral-7B    │
                        │   (Base Model)  │
                        └────────┬────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
              ▼                  ▼                  ▼
       ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
       │ Legal LoRA  │    │ Healthcare  │    │ Healthcare  │
       │   Adapter   │    │LoRA Adapter │    │LoRA Adapter │
       └──────┬──────┘    └──────┬──────┘    └──────┬──────┘
              │                  │                  │
              ▼                  ▼                  ▼
       ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
       │  Acme Law   │    │  MedCare    │    │    City     │
       │    Firm     │    │   Clinic    │    │  Hospital   │
       └─────────────┘    └─────────────┘    └─────────────┘
```

### How It Works in Code

```typescript
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // 1. IDENTIFY THE TENANT
    const url = new URL(request.url);
    const tenant = url.searchParams.get('tenant') || 'legal';

    // 2. QUERY D1 FOR CUSTOMER → ADAPTER MAPPING
    const customer = await env.DB.prepare(
      'SELECT * FROM customers WHERE subdomain = ?'
    ).bind(tenant).first();

    const adapter = await env.DB.prepare(
      'SELECT * FROM adapters WHERE id = ?'
    ).bind(customer.adapter_id).first();

    // 3. CALL THE SAME MODEL WITH DIFFERENT ADAPTER
    const response = await env.AI.run(
      '@cf/mistral/mistral-7b-instruct-v0.2-lora',  // SAME model for everyone
      {
        messages: [
          { role: 'system', content: adapter.system_prompt },
          { role: 'user', content: userMessage }
        ],
        lora: adapter.finetune_id,  // DIFFERENT adapter per customer
        raw: true,
        max_tokens: 512
      }
    );

    // 4. LOG USAGE FOR BILLING
    ctx.waitUntil(
      env.DB.prepare(
        'INSERT INTO usage_logs (customer_id, adapter_id, tokens_used) VALUES (?, ?, ?)'
      ).bind(customer.id, adapter.id, 512).run()
    );

    return Response.json({ response: response.response });
  }
};
```

### Request Flow Example

```
Request: POST /api/chat?tenant=health
Body: { "message": "What are symptoms of diabetes?" }

Step 1: Extract tenant = "health"

Step 2: Query D1
        SELECT * FROM customers WHERE subdomain = 'health'
        → { name: "MedCare Clinic", adapter_id: "healthcare" }
        
        SELECT * FROM adapters WHERE id = 'healthcare'
        → { finetune_id: "73256f47-e92b-454b-a9b5-4ca789243a42", 
            system_prompt: "You are a helpful medical assistant..." }

Step 3: Call Workers AI
        env.AI.run("@cf/mistral/mistral-7b-instruct-v0.2-lora", {
          messages: [...],
          lora: "73256f47-e92b-454b-a9b5-4ca789243a42"  // Healthcare adapter
        })

Step 4: Log to usage_logs table

Step 5: Return response with healthcare-specialized answer
```

---

## Usage Tracking & Analytics

### How Usage Is Logged

Every chat request automatically logs to the `usage_logs` table:

```typescript
// Non-blocking write using ctx.waitUntil()
ctx.waitUntil(
  env.DB.prepare(
    'INSERT INTO usage_logs (customer_id, adapter_id, tokens_used) VALUES (?, ?, ?)'
  ).bind(customer.id, adapter.id, 512).run()
);
```

### Pulling Usage Data

#### Via API

```bash
# Get usage statistics
curl "https://multi-tenant-lora.addresstilak.workers.dev/api/admin/usage?tenant=legal"
```

Response:
```json
[
  {
    "customer_name": "Acme Law Firm",
    "adapter_name": "Legal Assistant",
    "request_count": 3,
    "total_tokens": 1536
  },
  {
    "customer_name": "MedCare Clinic",
    "adapter_name": "Healthcare Assistant",
    "request_count": 1,
    "total_tokens": 512
  },
  {
    "customer_name": "City General Hospital",
    "adapter_name": "Healthcare Assistant",
    "request_count": 1,
    "total_tokens": 512
  }
]
```

#### Via Cloudflare Dashboard (D1 Console)

```sql
-- Usage summary by customer
SELECT 
  c.name as customer,
  a.name as adapter,
  COUNT(*) as requests,
  SUM(ul.tokens_used) as total_tokens
FROM usage_logs ul
JOIN customers c ON ul.customer_id = c.id
JOIN adapters a ON ul.adapter_id = a.id
GROUP BY c.id, a.id
ORDER BY requests DESC;

-- Usage by adapter (for adapter popularity)
SELECT 
  a.name as adapter,
  a.domain,
  COUNT(*) as total_requests,
  COUNT(DISTINCT ul.customer_id) as unique_customers
FROM usage_logs ul
JOIN adapters a ON ul.adapter_id = a.id
GROUP BY a.id;

-- Recent activity log
SELECT 
  c.name as customer,
  a.name as adapter,
  ul.tokens_used,
  ul.created_at
FROM usage_logs ul
JOIN customers c ON ul.customer_id = c.id
JOIN adapters a ON ul.adapter_id = a.id
ORDER BY ul.created_at DESC
LIMIT 20;

-- Daily usage trends
SELECT 
  DATE(created_at) as date,
  COUNT(*) as requests,
  SUM(tokens_used) as tokens
FROM usage_logs
GROUP BY DATE(created_at)
ORDER BY date DESC;
```

### Usage Data for Billing

The usage_logs table enables various billing models:

| Billing Model | SQL Query |
|---------------|-----------|
| **Per-request** | `SELECT customer_id, COUNT(*) * $0.01 as bill FROM usage_logs GROUP BY customer_id` |
| **Per-token** | `SELECT customer_id, SUM(tokens_used) * $0.0001 as bill FROM usage_logs GROUP BY customer_id` |
| **Monthly** | Add `WHERE created_at >= date('now', 'start of month')` |

---

## Step-by-Step Implementation

### Prerequisites

- Cloudflare account with Workers Paid plan
- Wrangler CLI installed (`npm install -g wrangler`)
- LoRA adapter files (adapter_config.json + adapter_model.safetensors)

### Step 1: Create the Project

```bash
npm create cloudflare@latest multi-tenant-lora -- --type=hello-world --ts
cd multi-tenant-lora
```

### Step 2: Create D1 Database

```bash
npx wrangler d1 create lora-tenants
```

### Step 3: Configure wrangler.jsonc

```jsonc
{
  "name": "multi-tenant-lora",
  "main": "src/index.ts",
  "compatibility_date": "2024-12-01",
  "ai": {
    "binding": "AI"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "lora-tenants",
      "database_id": "YOUR_DATABASE_ID"
    }
  ]
}
```

### Step 4: Upload LoRA Adapters

```bash
# Upload each adapter
npx wrangler ai finetune create "@cf/mistral/mistral-7b-instruct-v0.2-lora" "legal-lora" ./adapters/legal
npx wrangler ai finetune create "@cf/mistral/mistral-7b-instruct-v0.2-lora" "healthcare-lora" ./adapters/healthcare

# Get the finetune IDs
npx wrangler ai finetune list
```

### Step 5: Initialize Database Schema

```bash
npx wrangler d1 execute lora-tenants --remote --file=./schema.sql
```

### Step 6: Deploy

```bash
npm run deploy
```

---

## API Reference

### Chat Endpoint

```
POST /api/chat?tenant={subdomain}
Content-Type: application/json

{
  "message": "Your question here"
}
```

Response:
```json
{
  "response": "AI response text",
  "meta": {
    "customer": "Acme Law Firm",
    "adapter": "Legal Assistant",
    "domain": "legal",
    "finetune_id": "e31f0d7b-f53b-..."
  }
}
```

### Admin Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/admin/customers` | GET | List all customers with adapters |
| `/api/admin/adapters` | GET | List all available adapters |
| `/api/admin/usage` | GET | Usage statistics by customer/adapter |
| `/health` | GET | Health check with current tenant info |

---

## Production Considerations

### Security

- Add API key authentication for admin endpoints
- Validate tenant parameter against database
- Rate limit per customer
- Sanitize user input before AI calls

### Scaling

- D1 handles reads efficiently at edge
- Usage logging is non-blocking (ctx.waitUntil)
- Consider batching usage logs for high-traffic scenarios

### Monitoring

- Enable Workers Analytics
- Set up alerts for error rates
- Monitor D1 read/write metrics
- Track adapter popularity for capacity planning

### Billing Integration

```typescript
// Example: Calculate monthly bill
const bill = await env.DB.prepare(`
  SELECT 
    c.id,
    c.name,
    SUM(ul.tokens_used) as tokens,
    SUM(ul.tokens_used) * 0.0001 as amount
  FROM usage_logs ul
  JOIN customers c ON ul.customer_id = c.id
  WHERE ul.created_at >= date('now', 'start of month')
  GROUP BY c.id
`).all();
```

---

## Summary

| Component | Purpose | Location |
|-----------|---------|----------|
| **Finetune Storage** | Stores LoRA weights | Cloudflare internal (CLI access) |
| **D1 Database** | Customer routing & usage | Cloudflare D1 (Dashboard + SQL) |
| **Workers AI** | Model inference | Cloudflare edge |
| **Worker** | Request handling & routing | Your code |

The key insight: **Finetune Storage holds the "what" (adapter weights), D1 holds the "who gets what" (routing logic).**

---

## Quick Reference

```bash
# List adapters in Finetune Storage
wrangler ai finetune list

# Query D1 database
wrangler d1 execute lora-tenants --remote --command "SELECT * FROM customers"

# Check usage via API
curl "https://multi-tenant-lora.addresstilak.workers.dev/api/admin/usage?tenant=legal"

# Deploy updates
npm run deploy
```

**Live Demo:** https://multi-tenant-lora.addresstilak.workers.dev/?tenant=legal
