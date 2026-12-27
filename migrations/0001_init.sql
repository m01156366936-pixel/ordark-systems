CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  price_label TEXT NOT NULL DEFAULT 'Contact us',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS demos (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  demo_type TEXT NOT NULL DEFAULT 'external',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_products_public ON products(is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_demos_product ON demos(product_id, is_active, sort_order);

INSERT OR IGNORE INTO products(id,name,slug,category,summary,description,price_label,sort_order,is_published)
VALUES
('seed-erp','ERP Business Suite','erp-business-suite','ERP','Connect finance, sales, purchasing and operations in one clear workspace.','A unified view of business operations.','Request a demo',1,1),
('seed-warehouse','Warehouse Management','warehouse-management','WAREHOUSE','Track stock, movements, transfers and inventory with confidence.','Inventory visibility from receiving to dispatch.','Request a demo',2,1),
('seed-pos','POS & Cashier','pos-cashier','POINT OF SALE','A smooth checkout experience with clear sales and cashier workflows.','A practical point-of-sale workspace.','Request a demo',3,1);
