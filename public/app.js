let currentUser = null;

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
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
    const res = await fetch('/api/auth/login', {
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
    errorEl.textContent = 'Terjadi kesalahan';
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
    const res = await fetch('/api/auth/register', {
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
    errorEl.textContent = 'Terjadi kesalahan';
  }
});

document.getElementById('logoutBtnUser').addEventListener('click', async function() {
  await fetch('/api/auth/logout', { method: 'POST' });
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
    const res = await fetch('/api/my-orders');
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
        <div style="color:#555;font-size:0.9rem;margin-top:0.3rem;">
          📦 ${order.service_type}
        </div>
        ${order.status === 'waiting_payment' ? `
          <div style="background:#f8f9fa;padding:1rem;border-radius:0.5rem;margin-top:0.5rem;border:1px solid #e94560;">
            <p style="color:#e94560;font-weight:600;">💳 Silakan lakukan pembayaran</p>
            <div id="qris-container-${order.id}">
              <p style="color:#888;font-size:0.9rem;">Memuat QRIS...</p>
            </div>
            <form class="payment-proof-form" data-order="${order.id}" enctype="multipart/form-data" style="margin-top:0.5rem;">
              <input type="file" accept="image/*" required style="margin-bottom:0.3rem;">
              <button type="submit" style="background:#2ecc71;color:#fff;border:none;padding:0.3rem 1rem;border-radius:0.5rem;cursor:pointer;">Upload Bukti Bayar</button>
            </form>
          </div>
        ` : ''}
        ${order.status === 'paid' ? `
          <div style="background:#fff3cd;padding:0.5rem;border-radius:0.5rem;margin-top:0.5rem;">
            <p style="color:#856404;">⏳ Menunggu konfirmasi admin...</p>
          </div>
        ` : ''}
        ${order.status === 'confirmed' ? `
          <div style="background:#d4edda;padding:0.5rem;border-radius:0.5rem;margin-top:0.5rem;">
            <p style="color:#155724;">✅ Pembayaran dikonfirmasi! Menunggu pengiriman...</p>
          </div>
        ` : ''}
        ${order.status === 'shipped' ? `
          <div style="background:#d1ecf1;padding:0.5rem;border-radius:0.5rem;margin-top:0.5rem;">
            <p style="color:#0c5460;">📦 Barang dikirim!</p>
            ${order.order_result ? `<a href="${order.order_result}" target="_blank" style="color:#0066cc;">🔗 Download File</a>` : ''}
            <button onclick="markReceived(${order.id})" style="display:block;margin-top:0.3rem;background:#27ae60;color:#fff;border:none;padding:0.3rem 1rem;border-radius:0.5rem;cursor:pointer;">
              ✅ Saya Sudah Menerima (DONE)
            </button>
          </div>
        ` : ''}
        ${order.status === 'done' ? `
          <div style="background:#d4edda;padding:0.5rem;border-radius:0.5rem;margin-top:0.5rem;">
            <p style="color:#155724;">🎉 Pesanan Selesai!</p>
            ${order.invoice_number ? `<p style="font-size:0.8rem;color:#888;">Invoice: ${order.invoice_number}</p>` : ''}
          </div>
        ` : ''}
        <div style="color:#999;font-size:0.8rem;margin-top:0.3rem;">
          ${new Date(order.created_at).toLocaleDateString('id-ID')}
        </div>
      </div>
    `).join('');

    orders.forEach(order => {
      if (order.status === 'waiting_payment') {
        loadQrisForOrder(order.id);
      }
    });

    document.querySelectorAll('.payment-proof-form').forEach(form => {
      form.addEventListener('submit', async function(e) {
        e.preventDefault();
        const orderId = this.dataset.order;
        const file = this.querySelector('input[type="file"]').files[0];
        if (!file) {
          alert('Pilih file bukti transfer terlebih dahulu');
          return;
        }
        
        const fd = new FormData();
        fd.append('payment_proof', file);
        
        try {
          const res = await fetch(`/api/order/${orderId}/payment-proof`, {
            method: 'POST',
            body: fd
          });
          
          if (res.ok) {
            alert('✅ Bukti bayar berhasil diupload! Menunggu konfirmasi admin.');
            loadMyOrders();
          } else {
            alert('Gagal upload bukti bayar');
          }
        } catch (err) {
          alert('Error: ' + err.message);
        }
      });
    });
  } catch (error) {
    container.innerHTML = '<p>Gagal memuat data</p>';
  }
}

async function loadQrisForOrder(orderId) {
  try {
    const res = await fetch(`/api/order/${orderId}/qris`);
    const data = await res.json();
    const container = document.getElementById(`qris-container-${orderId}`);
    if (data.qris) {
      container.innerHTML = `<img src="${data.qris}" alt="QRIS" style="max-width:200px;border-radius:0.5rem;margin-top:0.5rem;">`;
    } else {
      container.innerHTML = '<p style="color:#888;font-size:0.9rem;">QRIS belum diupload oleh admin</p>';
    }
  } catch (err) {
    console.error('Load QRIS error:', err);
  }
}

window.markReceived = async function(orderId) {
  if (!confirm('Konfirmasi bahwa Anda sudah menerima barang/jasa?')) return;
  
  try {
    const res = await fetch(`/api/order/${orderId}/done`, {
      method: 'POST'
    });
    
    const result = await res.json();
    if (res.ok) {
      alert(`✅ Pesanan selesai!\nInvoice: ${result.receipt.invoice}`);
      loadMyOrders();
    } else {
      alert(result.error || 'Gagal konfirmasi');
    }
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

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
      <h3>${escapeHtml(item.name)}</h3>
      <p class="desc">${escapeHtml(item.desc)}</p>
    </div>
  `).join('');
}

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    const products = await res.json();
    const grid = document.getElementById('productList');
    
    if (products.length === 0) {
      grid.innerHTML = '<p style="text-align:center;color:#999;grid-column:1/-1;">Belum ada produk</p>';
      return;
    }
    
    grid.innerHTML = products.map(item => `
      <div class="product-card">
        ${item.image ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" class="product-image">` : '<div class="product-image" style="display:flex;align-items:center;justify-content:center;color:#999;">No Image</div>'}
        <div class="product-name">${escapeHtml(item.name)}</div>
        <div class="product-price">${escapeHtml(item.price)}</div>
        ${item.description ? `<div class="product-desc">${escapeHtml(item.description)}</div>` : ''}
        ${item.category ? `<div style="font-size:0.8rem;color:#888;">📂 ${escapeHtml(item.category)}</div>` : ''}
        <div class="product-stock">Stok: ${item.stock || 0}</div>
      </div>
    `).join('');
  } catch (error) {
    document.getElementById('productList').innerHTML = '<p>Gagal memuat produk</p>';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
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
    const res = await fetch('/api/order', {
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
    messageEl.textContent = 'Terjadi kesalahan, coba lagi';
    messageEl.style.display = 'block';
  }
});

checkAuth();
loadPrices();
loadProducts();
