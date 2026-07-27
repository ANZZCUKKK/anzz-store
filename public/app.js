// GANTI DENGAN URL TUNNEL KAMU!
const API_BASE = 'https://mold-urgent-islamic-police.trycloudflare.com';

let currentUser = null;

async function checkAuth() {
  try {
    const res = await fetch(API_BASE + '/api/auth/me');
    if (res.ok) {
      currentUser = await res.json();
      showUserUI();
    } else {
      showGuestUI();
    }
  } catch (error) {
    showGuestUI();
  }
}

function showUserUI() {
  document.getElementById('userInfo').style.display = 'flex';
  document.getElementById('loginFormContainer').style.display = 'none';
  document.getElementById('userName').textContent = currentUser.full_name;
  document.getElementById('orderRequiredMsg').style.display = 'none';
  document.getElementById('orderForm').style.display = 'block';
}

function showGuestUI() {
  document.getElementById('userInfo').style.display = 'none';
  document.getElementById('loginFormContainer').style.display = 'flex';
  document.getElementById('orderRequiredMsg').style.display = 'block';
  document.getElementById('orderForm').style.display = 'none';
}

document.getElementById('showLoginBtn').addEventListener('click', () => {
  document.getElementById('loginModal').style.display = 'flex';
});
document.getElementById('showRegisterBtn').addEventListener('click', () => {
  document.getElementById('registerModal').style.display = 'flex';
});
document.getElementById('closeLoginModal').addEventListener('click', () => {
  document.getElementById('loginModal').style.display = 'none';
});
document.getElementById('closeRegisterModal').addEventListener('click', () => {
  document.getElementById('registerModal').style.display = 'none';
});
document.getElementById('closeMyOrdersModal').addEventListener('click', () => {
  document.getElementById('myOrdersModal').style.display = 'none';
});

window.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) {
    e.target.style.display = 'none';
  }
});

document.getElementById('loginFormUser').addEventListener('submit', async function(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  const errorEl = document.getElementById('loginErrorUser');
  errorEl.textContent = '';
  
  try {
    const res = await fetch(API_BASE + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const result = await res.json();
    if (res.ok) {
      document.getElementById('loginModal').style.display = 'none';
      document.getElementById('loginEmail').value = '';
      document.getElementById('loginPassword').value = '';
      checkAuth();
    } else {
      errorEl.textContent = result.error || 'Login gagal';
    }
  } catch (error) {
    errorEl.textContent = 'Gagal koneksi ke server: ' + error.message;
  }
});

document.getElementById('registerForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const full_name = document.getElementById('regFullName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const password = document.getElementById('regPassword').value.trim();
  const errorEl = document.getElementById('registerError');
  errorEl.textContent = '';

  if (password.length < 6) {
    errorEl.textContent = 'Password minimal 6 karakter';
    return;
  }

  try {
    const res = await fetch(API_BASE + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, full_name, phone })
    });
    const result = await res.json();
    if (res.ok) {
      document.getElementById('registerModal').style.display = 'none';
      document.getElementById('regFullName').value = '';
      document.getElementById('regEmail').value = '';
      document.getElementById('regPhone').value = '';
      document.getElementById('regPassword').value = '';
      checkAuth();
    } else {
      errorEl.textContent = result.error || 'Registrasi gagal';
    }
  } catch (error) {
    errorEl.textContent = 'Gagal koneksi ke server: ' + error.message;
  }
});

document.getElementById('logoutBtnUser').addEventListener('click', async function() {
  await fetch(API_BASE + '/api/auth/logout', { method: 'POST' });
  currentUser = null;
  checkAuth();
});

document.getElementById('myOrdersBtn').addEventListener('click', async function() {
  const modal = document.getElementById('myOrdersModal');
  const container = document.getElementById('myOrdersList');
  container.innerHTML = 'Memuat...';
  modal.style.display = 'flex';
  await loadMyOrders();
});

async function loadMyOrders() {
  const container = document.getElementById('myOrdersList');
  try {
    const res = await fetch(API_BASE + '/api/my-orders');
    const orders = await res.json();
    if (orders.length === 0) {
      container.innerHTML = '<p style="text-align:center;color:#999;">Belum ada pesanan</p>';
      return;
    }
    container.innerHTML = orders.map(order => `
      <div class="order-item-user">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
          <strong>#${order.id}</strong>
          <span class="order-status-user status-${order.status}">${getStatusLabel(order.status)}</span>
        </div>
        <div style="color:#555;font-size:0.9rem;margin-top:0.3rem;">📦 ${order.service_type}</div>
        ${order.order_result ? `<div style="color:#27ae60;font-size:0.9rem;">✅ Hasil: ${order.order_result}</div>` : ''}
        <div style="color:#999;font-size:0.8rem;margin-top:0.3rem;">${new Date(order.created_at).toLocaleDateString('id-ID')}</div>
      </div>
    `).join('');
  } catch (error) {
    container.innerHTML = '<p>Gagal memuat data</p>';
  }
}

function getStatusLabel(status) {
  const labels = {
    'pending': '⏳ Menunggu',
    'processing': '🔄 Diproses',
    'waiting_payment': '💳 Menunggu Bayar',
    'paid': '✅ Dibayar',
    'confirmed': '✅ Dikonfirmasi',
    'shipped': '📦 Dikirim',
    'done': '🎉 Selesai'
  };
  return labels[status] || status;
}

document.getElementById('serviceType').addEventListener('change', function() {
  const websiteFields = document.getElementById('websiteFields');
  if (this.value === 'website') {
    websiteFields.style.display = 'block';
  } else {
    websiteFields.style.display = 'none';
  }
});

document.getElementById('orderForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const messageEl = document.getElementById('orderMessage');
  messageEl.className = 'order-message';
  messageEl.style.display = 'none';
  
  const formData = {
    service_type: document.getElementById('serviceType').value,
    customer_name: document.getElementById('customerName').value.trim(),
    customer_phone: document.getElementById('customerPhone').value.trim(),
    customer_email: document.getElementById('customerEmail').value.trim(),
    project_details: document.getElementById('projectDetails').value.trim(),
    website_type: document.getElementById('websiteType').value,
    website_pages: parseInt(document.getElementById('websitePages').value) || 0,
    additional_features: document.getElementById('additionalFeatures').value.trim(),
    budget_range: document.getElementById('budgetRange').value.trim(),
    deadline: document.getElementById('deadline').value
  };

  if (!formData.service_type || !formData.customer_name || !formData.customer_phone) {
    messageEl.className = 'order-message error';
    messageEl.textContent = 'Mohon isi layanan, nama, dan nomor HP';
    messageEl.style.display = 'block';
    return;
  }

  try {
    const res = await fetch(API_BASE + '/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const result = await res.json();
    if (res.ok) {
      messageEl.className = 'order-message success';
      messageEl.textContent = result.message || 'Pesanan berhasil dikirim!';
      messageEl.style.display = 'block';
      this.reset();
      document.getElementById('websiteFields').style.display = 'none';
    } else {
      messageEl.className = 'order-message error';
      messageEl.textContent = result.error || 'Gagal mengirim pesanan';
      messageEl.style.display = 'block';
    }
  } catch (error) {
    messageEl.className = 'order-message error';
    messageEl.textContent = 'Gagal koneksi ke server: ' + error.message;
    messageEl.style.display = 'block';
  }
});

async function loadPrices() {
  const grid = document.getElementById('priceList');
  const services = [
    { name: '📱 Nokos Murmer', desc: 'Yang nyari nokos murmer ke PM admin aja!' },
    { name: '🤖 Script Bot Tele/WA', desc: 'Jasa pembuatan script bot Telegram & WhatsApp custom' },
    { name: '🌐 Pembuatan Website', desc: 'Jasa pembuatan website profesional sesuai kebutuhan' },
    { name: '📦 Dan Lain-lain', desc: 'Info lengkap konsultasi via WhatsApp admin' }
  ];
  grid.innerHTML = services.map(item => `
    <div class="service-card">
      <h3>${item.name}</h3>
      <p class="desc">${item.desc}</p>
    </div>
  `).join('');
}

async function loadProducts() {
  try {
    const res = await fetch(API_BASE + '/api/products');
    const products = await res.json();
    const grid = document.getElementById('productList');
    if (products.length === 0) {
      grid.innerHTML = '<p style="text-align:center;color:#999;grid-column:1/-1;">Belum ada produk</p>';
      return;
    }
    grid.innerHTML = products.map(item => `
      <div class="product-card">
        ${item.image ? `<img src="${item.image}" alt="${item.name}" class="product-image">` : '<div class="product-image" style="display:flex;align-items:center;justify-content:center;color:#999;">No Image</div>'}
        <div class="product-name">${item.name}</div>
        <div class="product-price">${item.price}</div>
        ${item.description ? `<div class="product-desc">${item.description}</div>` : ''}
        ${item.category ? `<div style="font-size:0.8rem;color:#888;">📂 ${item.category}</div>` : ''}
        <div class="product-stock">Stok: ${item.stock || 0}</div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Load products error:', error);
  }
}

checkAuth();
loadPrices();
loadProducts();
