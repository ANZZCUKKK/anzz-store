const express = require('express');
const session = require('express-session');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const initSqlJs = require('sql.js');

const app = express();
const port = 3000;

const isAndroid = process.platform === 'android' || fs.existsSync('/sdcard');
if (isAndroid) {
  console.log('📱 Running on Android');
  if (!fs.existsSync('./database')) {
    fs.mkdirSync('./database', { recursive: true });
  }
  if (!fs.existsSync('./public/uploads')) {
    fs.mkdirSync('./public/uploads', { recursive: true });
  }
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  secret: 'anzzstore2025secretkey',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

let db;
const DB_PATH = './database/store.db';

async function initDatabase() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  
  db.run("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, full_name TEXT NOT NULL, phone TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
  db.run("CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_number TEXT UNIQUE, user_id INTEGER NOT NULL, service_type TEXT NOT NULL, customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL, customer_email TEXT, project_details TEXT, website_type TEXT, website_pages INTEGER, additional_features TEXT, budget_range TEXT, deadline TEXT, status TEXT DEFAULT 'pending', order_result TEXT, payment_proof TEXT, qris_image TEXT, completed_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id))");
  db.run("CREATE TABLE IF NOT EXISTS price_list (id INTEGER PRIMARY KEY AUTOINCREMENT, service_name TEXT NOT NULL, price TEXT NOT NULL, description TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price TEXT NOT NULL, description TEXT, image TEXT, category TEXT, stock INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
  db.run("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)");
  db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('qris_image', '')");

  const defaultPrices = [
    { service: 'Landing Page', price: 'Rp 500.000 - 1.500.000', desc: '1-3 halaman, responsif' },
    { service: 'Company Profile', price: 'Rp 2.000.000 - 5.000.000', desc: '5-10 halaman, CMS' },
    { service: 'E-commerce', price: 'Rp 5.000.000 - 15.000.000', desc: 'Full toko online' },
    { service: 'Dashboard Admin', price: 'Rp 3.000.000 - 8.000.000', desc: 'Custom dashboard' },
    { service: 'Bot Telegram', price: 'Rp 1.000.000 - 4.000.000', desc: 'Bot custom' },
    { service: 'Bot WhatsApp', price: 'Rp 1.500.000 - 5.000.000', desc: 'Auto reply, broadcast' },
    { service: 'Nokos Murmer', price: 'Rp 50.000 - 200.000', desc: 'Nomer kosongan' },
    { service: 'Maintenance', price: 'Rp 300.000/bulan', desc: 'Update & backup' }
  ];

  const countResult = db.exec('SELECT COUNT(*) as count FROM price_list');
  if (countResult.length === 0 || countResult[0].values[0][0] === 0) {
    defaultPrices.forEach(item => {
      db.run("INSERT INTO price_list (service_name, price, description) VALUES (?, ?, ?)", [item.service, item.price, item.desc]);
    });
  }

  saveDatabase();
  console.log('✅ Database initialized');
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function query(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  } catch (error) {
    console.error('Query error:', error);
    return [];
  }
}

function run(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    stmt.run();
    stmt.free();
    saveDatabase();
    const result = db.exec('SELECT last_insert_rowid() as id');
    return { lastID: result[0]?.values[0][0] || 0 };
  } catch (error) {
    console.error('Run error:', error);
    throw error;
  }
}

// ============ MULTER CONFIG ============
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    const uploadDir = './public/uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function(req, file, cb) {
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB max
});

if (!fs.existsSync('./public/uploads')) {
  fs.mkdirSync('./public/uploads', { recursive: true });
}

const TOKEN1 = 'anzzstore80';
const TOKEN2 = 'Achaa#z1lf5jyo@728';

function isAuthenticated(req, res, next) {
  if (req.session && req.session.authenticated) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

function isUserLoggedIn(req, res, next) {
  if (req.session && req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Silakan login terlebih dahulu' });
  }
}

function generateInvoice() {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = String(Math.floor(1000 + Math.random() * 9000));
  return 'INV-' + year + month + day + '-' + random;
}

// ============ ADMIN AUTH ============
app.post('/api/admin/login', (req, res) => {
  const { token1, token2 } = req.body;
  console.log('Login attempt:', { token1, token2 });
  
  if (token1 === TOKEN1 && token2 === TOKEN2) {
    req.session.authenticated = true;
    res.json({ success: true });
  } else {
    res.status(401).json({ error: 'Token tidak valid' });
  }
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// ============ USER AUTH ============
app.post('/api/auth/register', async (req, res) => {
  const { email, password, full_name, phone } = req.body;
  
  if (!email || !password || !full_name || !phone) {
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  }
  
  try {
    run("INSERT INTO users (email, password, full_name, phone) VALUES (?, ?, ?, ?)", [email, password, full_name, phone]);
    const users = query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length > 0) {
      req.session.userId = users[0].id;
      res.json({ success: true, user: { id: users[0].id, email, full_name, phone } });
    }
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return res.status(400).json({ error: 'Email sudah terdaftar' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan password wajib diisi' });
  }
  
  const users = query('SELECT * FROM users WHERE email = ?', [email]);
  
  if (users.length === 0) {
    return res.status(401).json({ error: 'Email atau password salah' });
  }
  
  const user = users[0];
  if (password !== user.password) {
    return res.status(401).json({ error: 'Email atau password salah' });
  }
  
  req.session.userId = user.id;
  res.json({ success: true, user: { id: user.id, email: user.email, full_name: user.full_name, phone: user.phone } });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  
  const users = query('SELECT id, email, full_name, phone, created_at FROM users WHERE id = ?', [req.session.userId]);
  if (users.length === 0) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json(users[0]);
});

// ============ ORDER ============
app.post('/api/order', isUserLoggedIn, (req, res) => {
  const { service_type, customer_name, customer_phone, customer_email, project_details, website_type, website_pages, additional_features, budget_range, deadline } = req.body;
  
  if (!service_type || !customer_name || !customer_phone) {
    res.status(400).json({ error: 'Service type, nama, dan nomor HP wajib diisi' });
    return;
  }
  
  const userId = req.session.userId;
  
  try {
    run("INSERT INTO orders (user_id, service_type, customer_name, customer_phone, customer_email, project_details, website_type, website_pages, additional_features, budget_range, deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')", [userId, service_type, customer_name, customer_phone, customer_email || '', project_details || '', website_type || '', website_pages || 0, additional_features || '', budget_range || '', deadline || '']);
    const orders = query('SELECT last_insert_rowid() as id');
    res.json({ success: true, order_id: orders[0]?.id || 0, message: 'Pesanan berhasil dikirim! Admin akan segera menghubungi Anda.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/my-orders', isUserLoggedIn, (req, res) => {
  const userId = req.session.userId;
  const orders = query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  res.json(orders);
});

app.get('/api/order/:id/qris', isUserLoggedIn, (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  const orders = query('SELECT qris_image FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
  
  if (orders.length === 0) {
    res.status(404).json({ error: 'Order tidak ditemukan' });
    return;
  }
  res.json({ qris: orders[0].qris_image || '' });
});

app.post('/api/order/:id/payment-proof', isUserLoggedIn, upload.single('payment_proof'), (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  const filePath = req.file ? '/uploads/' + req.file.filename : '';
  
  const orders = query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
  if (orders.length === 0) {
    res.status(404).json({ error: 'Order tidak ditemukan' });
    return;
  }
  
  try {
    run("UPDATE orders SET payment_proof = ?, status = 'paid' WHERE id = ?", [filePath, id]);
    res.json({ success: true, proof: filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/order/:id/done', isUserLoggedIn, (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  const orders = query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
  if (orders.length === 0) {
    res.status(404).json({ error: 'Order tidak ditemukan' });
    return;
  }
  
  const order = orders[0];
  if (order.status !== 'shipped') {
    res.status(400).json({ error: 'Barang belum dikirim oleh admin' });
    return;
  }
  
  const invoiceNumber = order.invoice_number || generateInvoice();
  
  try {
    run("UPDATE orders SET status = 'done', invoice_number = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?", [invoiceNumber, id]);
    
    const updated = query('SELECT orders.*, users.full_name as user_name, users.email as user_email FROM orders LEFT JOIN users ON orders.user_id = users.id WHERE orders.id = ?', [id]);
    
    const receipt = {
      invoice: invoiceNumber,
      customer: updated[0].customer_name,
      email: updated[0].user_email || updated[0].customer_email || '-',
      phone: updated[0].customer_phone,
      service: updated[0].service_type,
      date: new Date().toISOString(),
      status: 'LUNAS'
    };
    
    res.json({ success: true, receipt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ ADMIN ORDER ============
app.get('/api/admin/orders', isAuthenticated, (req, res) => {
  const rows = query('SELECT orders.*, users.email, users.full_name as user_full_name, users.phone as user_phone FROM orders LEFT JOIN users ON orders.user_id = users.id ORDER BY orders.created_at DESC');
  res.json(rows);
});

app.put('/api/admin/orders/:id/status', isAuthenticated, (req, res) => {
  const { status, order_result } = req.body;
  const { id } = req.params;
  
  let sql = 'UPDATE orders SET status = ?';
  let params = [status];
  
  if (status === 'done') {
    sql += ', completed_at = CURRENT_TIMESTAMP';
  }
  
  if (order_result !== undefined) {
    sql += ', order_result = ?';
    params.push(order_result);
  }
  
  sql += ' WHERE id = ?';
  params.push(id);
  
  try {
    run(sql, params);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/orders/:id/set-qris', isAuthenticated, (req, res) => {
  const { id } = req.params;
  const { qris_image } = req.body;
  
  if (!qris_image) {
    res.status(400).json({ error: 'QRIS image wajib diisi' });
    return;
  }
  
  try {
    run("UPDATE orders SET qris_image = ? WHERE id = ?", [qris_image, id]);
    res.json({ success: true, qris: qris_image });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/orders/:id/confirm-payment', isAuthenticated, (req, res) => {
  const { id } = req.params;
  
  try {
    run("UPDATE orders SET status = 'confirmed' WHERE id = ?", [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ SHIP ORDER (UPLOAD FILE) ============
app.post('/api/admin/orders/:id/ship', isAuthenticated, upload.single('file_result'), (req, res) => {
  const { id } = req.params;
  
  console.log('📤 Menerima upload file untuk order:', id);
  console.log('📁 File:', req.file);
  console.log('📦 Body:', req.body);
  
  if (!req.file) {
    console.log('❌ Tidak ada file yang diterima');
    res.status(400).json({ error: 'File hasil pekerjaan wajib diupload' });
    return;
  }
  
  const filePath = '/uploads/' + req.file.filename;
  console.log('✅ File tersimpan di:', filePath);
  
  try {
    run("UPDATE orders SET order_result = ?, status = 'shipped' WHERE id = ?", [filePath, id]);
    res.json({ success: true, file: filePath });
  } catch (err) {
    console.log('❌ Database error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/orders/:id/view-payment', isAuthenticated, (req, res) => {
  const { id } = req.params;
  
  const orders = query('SELECT payment_proof FROM orders WHERE id = ?', [id]);
  if (orders.length === 0 || !orders[0].payment_proof) {
    res.status(404).json({ error: 'Bukti bayar tidak ditemukan' });
    return;
  }
  
  res.json({ proof: orders[0].payment_proof });
});

// ============ ADMIN SETTINGS ============
app.get('/api/admin/settings/qris', isAuthenticated, (req, res) => {
  const results = query('SELECT value FROM settings WHERE key = "qris_image"');
  res.json({ qris: results.length > 0 ? results[0].value : '' });
});

app.post('/api/admin/settings/qris', isAuthenticated, upload.single('qris'), (req, res) => {
  const filePath = req.file ? '/uploads/' + req.file.filename : '';
  
  try {
    run("UPDATE settings SET value = ? WHERE key = 'qris_image'", [filePath]);
    res.json({ success: true, path: filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ ADMIN PRICES ============
app.get('/api/admin/prices', isAuthenticated, (req, res) => {
  const rows = query('SELECT * FROM price_list ORDER BY id');
  res.json(rows);
});

app.post('/api/admin/prices', isAuthenticated, (req, res) => {
  const { service_name, price, description } = req.body;
  if (!service_name || !price) {
    res.status(400).json({ error: 'Service name dan price wajib diisi' });
    return;
  }
  
  try {
    run("INSERT INTO price_list (service_name, price, description) VALUES (?, ?, ?)", [service_name, price, description || '']);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/prices/:id', isAuthenticated, (req, res) => {
  const { service_name, price, description } = req.body;
  const { id } = req.params;
  
  try {
    run("UPDATE price_list SET service_name = ?, price = ?, description = ? WHERE id = ?", [service_name, price, description || '', id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/prices/:id', isAuthenticated, (req, res) => {
  const { id } = req.params;
  
  try {
    run('DELETE FROM price_list WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ PRODUCTS ============
app.get('/api/products', (req, res) => {
  const rows = query('SELECT * FROM products ORDER BY created_at DESC');
  res.json(rows);
});

app.post('/api/admin/products', isAuthenticated, upload.single('image'), (req, res) => {
  const { name, price, description, category, stock } = req.body;
  const imagePath = req.file ? '/uploads/' + req.file.filename : '';
  
  if (!name || !price) {
    return res.status(400).json({ error: 'Nama dan harga wajib diisi' });
  }
  
  try {
    run("INSERT INTO products (name, price, description, image, category, stock) VALUES (?, ?, ?, ?, ?, ?)", [name, price, description || '', imagePath, category || '', stock || 0]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/products/:id', isAuthenticated, (req, res) => {
  const { id } = req.params;
  
  const products = query('SELECT image FROM products WHERE id = ?', [id]);
  if (products.length > 0 && products[0].image) {
    const filePath = './public' + products[0].image;
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  
  try {
    run('DELETE FROM products WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices', (req, res) => {
  const rows = query('SELECT * FROM price_list ORDER BY id');
  res.json(rows);
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
});

initDatabase().then(() => {
  app.listen(port, '0.0.0.0', () => {
    console.log('🚀 ANZZ STORE running at http://localhost:' + port);
    if (isAndroid) {
      console.log('📱 Akses dari perangkat lain: http://[IP-ANDROID]:' + port);
    }
  });
});
