-- Adapters table: stores all uploaded LoRA adapters
CREATE TABLE IF NOT EXISTS adapters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  finetune_id TEXT NOT NULL,
  description TEXT,
  domain TEXT NOT NULL,
  system_prompt TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Customers table: maps subdomains to adapters
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  subdomain TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  adapter_id TEXT NOT NULL,
  api_key TEXT NOT NULL UNIQUE,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (adapter_id) REFERENCES adapters(id)
);

-- Usage tracking
CREATE TABLE IF NOT EXISTS usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL,
  adapter_id TEXT NOT NULL,
  tokens_used INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (adapter_id) REFERENCES adapters(id)
);

-- Seed adapters with actual finetune IDs
INSERT INTO adapters (id, name, finetune_id, description, domain, system_prompt) VALUES
  ('legal', 'Legal Assistant', 'e31f0d7b-f53b-4fa9-ba86-73bffafaa216', 'Legal document analysis and advice', 'legal', 'You are a knowledgeable legal assistant. Provide clear, accurate information about legal concepts, terminology, and procedures. Always remind users that your responses are for informational purposes only and do not constitute legal advice.'),
  ('healthcare', 'Healthcare Assistant', '73256f47-e92b-454b-a9b5-4ca789243a42', 'Medical Q&A and health information', 'healthcare', 'You are a helpful medical assistant. Provide health information clearly and compassionately. Always remind users to consult a qualified healthcare professional for medical concerns. This is for informational purposes only.');

-- Seed demo customers
INSERT INTO customers (id, subdomain, name, adapter_id, api_key) VALUES
  ('cust_legal_demo', 'legal', 'Acme Law Firm', 'legal', 'sk_legal_demo_key_123'),
  ('cust_health_demo', 'health', 'MedCare Clinic', 'healthcare', 'sk_health_demo_key_456'),
  ('cust_legal_corp', 'corporate', 'Corporate Legal Inc', 'legal', 'sk_corp_legal_key_789');
