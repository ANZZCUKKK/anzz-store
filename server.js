const express = require('express');
const session = require('express-session');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  secret: 'anzzstore2025secretkey',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

const SUPABASE_URL = 'https://qhynwovpbhyktkthnvs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoeW53b3ZwYmh5dGt0dGtobnZzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxNzMwNjUsImV4cCI6MjEwMDc0OTA2NX0.iinlAbWVsUGJ_xlSGPZQhuJWscAOin9pNRsyoy4qnaQ';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function initDatabase() {
  try {
    await supabase.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await supabase.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        invoice_number TEXT UNIQUE,
        user_id INTEGER NOT NULL,
        service_type TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        customer_email TEXT,
        project_details TEXT,
        website_type TEXT,
        website_pages INTEGER,
        additional_features TEXT,
        budget_range TEXT,
        deadline TEXT,
        status TEXT DEFAULT 'pending',
        order_result TEXT,
        payment_proof TEXT,
        qris_image TEXT,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);
    
    await supabase.query(`
      CREATE TABLE IF NOT EXISTS price_list (
        id SERIAL PRIMARY KEY,
        service_name TEXT NOT NULL,
        price TEXT NOT NULL,
        description TEXT
      )
    `);
    
    await supabase.query(`
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        price TEXT NOT NULL,
        description TEXT,
        image TEXT,
        category TEXT,
        stock INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await supabase.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);
    
    await supabase.query(`
      INSERT INTO settings (key, value) VALUES ('qris_image', '') ON CONFLICT (key) DO NOTHING
    `);
    
    console.log('✅ Database initialized');
  } catch (err) {
    console.error('Database init error:', err);
  }
}

const storage = multer.diskStorage({
  destination: './public/uploads/',
  filename: function(req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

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

app.post('/api/auth/register', async (req, res) => {
  const { email, password, full_name, phone } = req.body;
  
  if (!email || !password || !full_name || !phone) {
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  }
  
  try {
    const { data, error } = await supabase
      .from('users')
      .insert([{ email, password, full_name, phone }])
      .select();
    
    if (error) throw error;
    
    if (data && data.length > 0) {
      req.session.userId = data[0].id;
      res.json({ success: true, user: data[0] });
    }
  } catch (err) {
    if (err.message && err.message.includes('duplicate key')) {
      return res.status(400).json({ error: 'Email sudah terdaftar' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan password wajib diisi' });
  }
  
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email);
    
    if (error) throw error;
    
    if (!data || data.length === 0) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }
    
    const user = data[0];
    if (password !== user.password) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }
    
    req.session.userId = user.id;
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, full_name, phone, created_at')
      .eq('id', req.session.userId);
    
    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(data[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/order', isUserLoggedIn, async (req, res) => {
  const { service_type, customer_name, customer_phone, customer_email, project_details, website_type, website_pages, additional_features, budget_range, deadline } = req.body;
  
  if (!service_type || !customer_name || !customer_phone) {
    res.status(400).json({ error: 'Service type, nama, dan nomor HP wajib diisi' });
    return;
  }
  
  const userId = req.session.userId;
  
  try {
    const { data, error } = await supabase
      .from('orders')
      .insert([{
        user_id: userId,
        service_type,
        customer_name,
        customer_phone,
        customer_email: customer_email || '',
        project_details: project_details || '',
        website_type: website_type || '',
        website_pages: website_pages || 0,
        additional_features: additional_features || '',
        budget_range: budget_range || '',
        deadline: deadline || '',
        status: 'pending'
      }])
      .select();
    
    if (error) throw error;
    
    res.json({ 
      success: true, 
      order_id: data[0]?.id || 0,
      message: 'Pesanan berhasil dikirim! Admin akan segera menghubungi Anda.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/my-orders', isUserLoggedIn, async (req, res) => {
  const userId = req.session.userId;
  
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/order/:id/qris', isUserLoggedIn, async (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('qris_image')
      .eq('id', id)
      .eq('user_id', userId);
    
    if (error) throw error;
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }
    res.json({ qris: data[0]?.qris_image || '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/order/:id/payment-proof', isUserLoggedIn, upload.single('payment_proof'), async (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  const filePath = req.file ? '/uploads/' + req.file.filename : '';
  
  try {
    const { error } = await supabase
      .from('orders')
      .update({ payment_proof: filePath, status: 'paid' })
      .eq('id', id)
      .eq('user_id', userId);
    
    if (error) throw error;
    res.json({ success: true, proof: filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/order/:id/done', isUserLoggedIn, async (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  try {
    const { data: orderData, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId);
    
    if (orderError) throw orderError;
    if (!orderData || orderData.length === 0) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }
    
    const order = orderData[0];
    if (order.status !== 'shipped') {
      res.status(400).json({ error: 'Barang belum dikirim oleh admin' });
      return;
    }
    
    const invoiceNumber = order.invoice_number || generateInvoice();
    
    const { data, error } = await supabase
      .from('orders')
      .update({ 
        status: 'done', 
        invoice_number: invoiceNumber, 
        completed_at: new Date().toISOString() 
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    const receipt = {
      invoice: invoiceNumber,
      customer: order.customer_name,
      email: order.customer_email || '-',
      phone: order.customer_phone,
      service: order.service_type,
      date: new Date().toISOString(),
      status: 'LUNAS'
    };
    
    res.json({ success: true, receipt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/orders', isAuthenticated, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/orders/:id/status', isAuthenticated, async (req, res) => {
  const { status, order_result } = req.body;
  const { id } = req.params;
  
  const updateData = { status };
  if (status === 'done') {
    updateData.completed_at = new Date().toISOString();
  }
  if (order_result !== undefined) {
    updateData.order_result = order_result;
  }
  
  try {
    const { error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/orders/:id/set-qris', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  const { qris_image } = req.body;
  
  if (!qris_image) {
    res.status(400).json({ error: 'QRIS image wajib diisi' });
    return;
  }
  
  try {
    const { error } = await supabase
      .from('orders')
      .update({ qris_image })
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true, qris: qris_image });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/orders/:id/confirm-payment', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  
  try {
    const { error } = await supabase
      .from('orders')
      .update({ status: 'confirmed' })
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/orders/:id/ship', isAuthenticated, upload.single('file_result'), async (req, res) => {
  const { id } = req.params;
  
  console.log('📤 Menerima upload file untuk order:', id);
  console.log('📁 File:', req.file);
  
  if (!req.file) {
    console.log('❌ Tidak ada file yang diterima');
    res.status(400).json({ error: 'File hasil pekerjaan wajib diupload' });
    return;
  }
  
  const filePath = '/uploads/' + req.file.filename;
  console.log('✅ File tersimpan di:', filePath);
  
  try {
    const { error } = await supabase
      .from('orders')
      .update({ order_result: filePath, status: 'shipped' })
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true, file: filePath });
  } catch (err) {
    console.log('❌ Database error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/orders/:id/view-payment', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('payment_proof')
      .eq('id', id);
    
    if (error) throw error;
    if (!data || data.length === 0 || !data[0].payment_proof) {
      res.status(404).json({ error: 'Bukti bayar tidak ditemukan' });
      return;
    }
    res.json({ proof: data[0].payment_proof });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/settings/qris', isAuthenticated, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'qris_image');
    
    if (error) throw error;
    res.json({ qris: data && data.length > 0 ? data[0].value : '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/settings/qris', isAuthenticated, upload.single('qris'), async (req, res) => {
  const filePath = req.file ? '/uploads/' + req.file.filename : '';
  
  try {
    const { error } = await supabase
      .from('settings')
      .update({ value: filePath })
      .eq('key', 'qris_image');
    
    if (error) throw error;
    res.json({ success: true, path: filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/prices', isAuthenticated, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('price_list')
      .select('*')
      .order('id');
    
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/prices', isAuthenticated, async (req, res) => {
  const { service_name, price, description } = req.body;
  if (!service_name || !price) {
    res.status(400).json({ error: 'Service name dan price wajib diisi' });
    return;
  }
  
  try {
    const { data, error } = await supabase
      .from('price_list')
      .insert([{ service_name, price, description: description || '' }])
      .select();
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/prices/:id', isAuthenticated, async (req, res) => {
  const { service_name, price, description } = req.body;
  const { id } = req.params;
  
  try {
    const { error } = await supabase
      .from('price_list')
      .update({ service_name, price, description: description || '' })
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/prices/:id', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  
  try {
    const { error } = await supabase
      .from('price_list')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/products', isAuthenticated, upload.single('image'), async (req, res) => {
  const { name, price, description, category, stock } = req.body;
  const imagePath = req.file ? '/uploads/' + req.file.filename : '';
  
  if (!name || !price) {
    return res.status(400).json({ error: 'Nama dan harga wajib diisi' });
  }
  
  try {
    const { data, error } = await supabase
      .from('products')
      .insert([{ name, price, description: description || '', image: imagePath, category: category || '', stock: stock || 0 }])
      .select();
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/products/:id', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('price_list')
      .select('*')
      .order('id');
    
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
});

initDatabase().then(() => {
  app.listen(port, '0.0.0.0', () => {
    console.log('🚀 ANZZ STORE running at http://localhost:' + port);
  });
});
