const API = '/api/admin';

document.getElementById('loginForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const token1 = document.getElementById('token1').value.trim();
  const token2 = document.getElementById('token2').value.trim();
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = '';
  
  if (!token1 || !token2) {
    errorEl.textContent = 'Mohon isi kedua token';
    return;
  }
  
  try {
    const res = await fetch(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token1, token2 })
    });
    
    const result = await res.json();
    
    if (res.ok) {
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('dashboardScreen').style.display = 'block';
      loadOrders();
      loadPrices();
      loadQris();
      loadProducts();
    } else {
      errorEl.textContent = result.error || 'Token tidak valid';
    }
  } catch (error) {
    errorEl.textContent = 'Terjadi kesalahan, coba lagi';
    console.error('Login error:', error);
  }
});

document.getElementById('logoutBtn').addEventListener('click', async function() {
  await fetch(`${API}/logout`, { method: 'POST' });
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('dashboardScreen').style.display = 'none';
  document.getElementById('token1').value = '';
  document.getElementById('token2').value = '';
});

async function loadOrders() {
  try {
    const res = await fetch(`${API}/orders`);
    const orders = await res.json();
    const container = document.getElementById('ordersList');
    
    if (orders.length === 0) {
      container.innerHTML = '<p style="text-align:center;color:#999;">Belum ada pesanan</p>';
      return;
    }
    
    container.innerHTML = orders.map(order => `
      <div class="order-item" data-id="${order.id}">
        <div class="order-header">
          <span class="order-id">#${order.id} ${order.invoice_number ? '| ' + order.invoice_number : ''}</span>
          <span class="status-badge status-${order.status}">${getStatusLabel(order.status)}</span>
        </div>
        <div class="order-details">
          <span>👤 ${escapeHtml(order.customer_name)}</span>
          <span>📱 ${escapeHtml(order.customer_phone)}</span>
          <span>📦 ${escapeHtml(order.service_type)}</span>
          <span>📅 ${new Date(order.created_at).toLocaleDateString('id-ID')}</span>
          ${order.user_full_name ? `<span>🔑 ${escapeHtml(order.user_full_name)}</span>` : ''}
        </div>
        ${order.project_details ? `<div style="color:#666;font-size:0.9rem;margin:0.3rem 0;">📝 ${escapeHtml(order.project_details)}</div>` : ''}
        ${order.order_result ? `<div style="color:#27ae60;font-size:0.9rem;">✅ Hasil: ${escapeHtml(order.order_result)}</div>` : ''}
        ${order.payment_proof ? `<div style="color:#8e44ad;font-size:0.9rem;">💳 Bukti bayar: <a href="${order.payment_proof}" target="_blank">Lihat</a></div>` : ''}
        <div class="order-actions">
          ${getStatusButtons(order)}
        </div>
        ${order.status === 'done' ? `<div class="invoice-box"><h3>🧾 STRUK PEMBAYARAN</h3>
          <div class="receipt-row"><span>Invoice</span><span>${order.invoice_number || '-'}</span></div>
          <div class="receipt-row"><span>Pelanggan</span><span>${escapeHtml(order.customer_name)}</span></div>
          <div class="receipt-row"><span>Layanan</span><span>${escapeHtml(order.service_type)}</span></div>
          <div class="receipt-row"><span>Tanggal</span><span>${new Date(order.completed_at).toLocaleDateString('id-ID')}</span></div>
          <div class="receipt-total">✅ LUNAS</div>
        </div>` : ''}
      </div>
    `).join('');
  } catch (error) {
    document.getElementById('ordersList').innerHTML = '<p>Gagal memuat data</p>';
    console.error('Load orders error:', error);
  }
}

function getStatusLabel(status) {
  const labels = {
    'pending': '⏳ Menunggu',
    'processing': '🔄 Diproses',
    'waiting_payment': '💳 Menunggu Bayar',
    'paid': '✅ Dibayar',
    'done': '🎉 Selesai'
  };
  return labels[status] || status;
}

function getStatusButtons(order) {
  const buttons = [];
  const id = order.id;
  
  if (order.status === 'pending') {
    buttons.push(`<button class="btn-processing" onclick="updateStatus(${id}, 'processing')">Mulai Proses</button>`);
  }
  
  if (order.status === 'processing') {
    buttons.push(`<button class="btn-waiting" onclick="updateStatus(${id}, 'waiting_payment', true)">Siap Bayar</button>`);
  }
  
  if (order.status === 'waiting_payment') {
    buttons.push(`<button class="btn-payment" onclick="uploadPayment(${id})">Upload Bukti Bayar</button>`);
  }
  
  if (order.status === 'paid') {
    buttons.push(`<button class="btn-done-final" onclick="markDone(${id})">Selesai & Cetak Struk</button>`);
  }
  
  return buttons.join(' ');
}

async function updateStatus(id, status, needResult = false) {
  try {
    let order_result = '';
    if (needResult) {
      order_result = prompt('Masukkan hasil pekerjaan (link website/file script):');
      if (order_result === null) return;
    }
    
    const res = await fetch(`${API}/orders/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, order_result })
    });
    
    if (res.ok) {
      loadOrders();
    } else {
      alert('Gagal update status');
    }
  } catch (error) {
    alert('Terjadi kesalahan');
  }
}

async function uploadPayment(id) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async function() {
    if (!this.files[0]) return;
    
    const formData = new FormData();
    formData.append('payment_proof', this.files[0]);
    
    try {
      const res = await fetch(`${API}/orders/${id}/payment`, {
        method: 'POST',
        body: formData
      });
      
      if (res.ok) {
        loadOrders();
        alert('Bukti bayar berhasil diupload!');
      } else {
        alert('Gagal upload bukti bayar');
      }
    } catch (error) {
      alert('Terjadi kesalahan');
    }
  };
  input.click();
}

async function markDone(id) {
  if (!confirm('Konfirmasi pesanan selesai? Struk akan dicetak otomatis.')) return;
  
  try {
    const res = await fetch(`${API}/orders/${id}/done`, {
      method: 'POST'
    });
    
    const result = await res.json();
    if (res.ok) {
      alert(`✅ Pesanan selesai!\nInvoice: ${result.receipt.invoice}`);
      loadOrders();
    } else {
      alert('Gagal menyelesaikan pesanan');
    }
  } catch (error) {
    alert('Terjadi kesalahan');
  }
}

async function loadPrices() {
  try {
    const res = await fetch(`${API}/prices`);
    const prices = await res.json();
    const container = document.getElementById('priceList');
    
    if (prices.length === 0) {
      container.innerHTML = '<p style="text-align:center;color:#999;">Belum ada harga</p>';
      return;
    }
    
    container.innerHTML = prices.map(item => `
      <div class="price-list-item">
        <div class="pl-info">
          <span class="pl-name">${escapeHtml(item.service_name)}</span>
          <span class="pl-price">${escapeHtml(item.price)}</span>
          <span class="pl-desc">${escapeHtml(item.description || '')}</span>
        </div>
        <div class="pl-actions">
          <button class="delete-btn" onclick="deletePrice(${item.id})">Hapus</button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    document.getElementById('priceList').innerHTML = '<p>Gagal memuat data</p>';
    console.error('Load prices error:', error);
  }
}

async function deletePrice(id) {
  if (!confirm('Hapus harga ini?')) return;
  
  try {
    const res = await fetch(`${API}/prices/${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadPrices();
    }
  } catch (error) {}
}

document.getElementById('priceForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const service_name = document.getElementById('serviceName').value.trim();
  const price = document.getElementById('servicePrice').value.trim();
  const description = document.getElementById('serviceDesc').value.trim();
  
  if (!service_name || !price) return;
  
  try {
    const res = await fetch(`${API}/prices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_name, price, description })
    });
    
    if (res.ok) {
      document.getElementById('serviceName').value = '';
      document.getElementById('servicePrice').value = '';
      document.getElementById('serviceDesc').value = '';
      loadPrices();
    }
  } catch (error) {}
});

async function loadQris() {
  try {
    const res = await fetch(`${API}/settings/qris`);
    const data = await res.json();
    const preview = document.getElementById('qrisPreview');
    if (data.qris) {
      preview.innerHTML = `<img src="${data.qris}" alt="QRIS">`;
    } else {
      preview.innerHTML = '<p style="color:#999;">Belum ada QRIS diupload</p>';
    }
  } catch (error) {
    console.error('Load QRIS error:', error);
  }
}

document.getElementById('qrisForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const file = document.getElementById('qrisFile').files[0];
  if (!file) return;
  
  const formData = new FormData();
  formData.append('qris', file);
  
  try {
    const res = await fetch(`${API}/settings/qris`, {
      method: 'POST',
      body: formData
    });
    
    if (res.ok) {
      alert('QRIS berhasil diupload!');
      loadQris();
      document.getElementById('qrisFile').value = '';
    } else {
      alert('Gagal upload QRIS');
    }
  } catch (error) {
    alert('Terjadi kesalahan');
  }
});

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    const products = await res.json();
    const container = document.getElementById('productList');
    
    if (products.length === 0) {
      container.innerHTML = '<p style="text-align:center;color:#999;">Belum ada produk</p>';
      return;
    }
    
    container.innerHTML = products.map(item => `
      <div class="product-item" data-id="${item.id}">
        ${item.image ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" class="product-image">` : '<div class="product-image" style="display:flex;align-items:center;justify-content:center;color:#999;height:150px;">No Image</div>'}
        <div class="product-name">${escapeHtml(item.name)}</div>
        <div class="product-price">${escapeHtml(item.price)}</div>
        ${item.description ? `<div class="product-desc">${escapeHtml(item.description)}</div>` : ''}
        ${item.category ? `<span class="product-category">${escapeHtml(item.category)}</span>` : ''}
        <div style="font-size:0.8rem;color:#888;">Stok: ${item.stock || 0}</div>
        <div class="product-actions">
          <button class="delete-btn" onclick="deleteProduct(${item.id})">Hapus</button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    document.getElementById('productList').innerHTML = '<p>Gagal memuat produk</p>';
    console.error('Load products error:', error);
  }
}

async function deleteProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  
  try {
    const res = await fetch(`${API}/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadProducts();
    }
  } catch (error) {}
}

document.getElementById('showAddProductBtn').addEventListener('click', function() {
  const form = document.getElementById('addProductForm');
  form.style.display = form.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('cancelAddProduct').addEventListener('click', function() {
  document.getElementById('addProductForm').style.display = 'none';
  document.getElementById('productForm').reset();
});

document.getElementById('productForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const formData = new FormData();
  formData.append('name', document.getElementById('productName').value.trim());
  formData.append('price', document.getElementById('productPrice').value.trim());
  formData.append('description', document.getElementById('productDesc').value.trim());
  formData.append('category', document.getElementById('productCategory').value.trim());
  formData.append('stock', document.getElementById('productStock').value || 0);
  
  const imageFile = document.getElementById('productImage').files[0];
  if (imageFile) {
    formData.append('image', imageFile);
  }
  
  try {
    const res = await fetch(`${API}/products`, {
      method: 'POST',
      body: formData
    });
    
    if (res.ok) {
      alert('Produk berhasil ditambahkan!');
      document.getElementById('productForm').reset();
      document.getElementById('addProductForm').style.display = 'none';
      loadProducts();
    } else {
      const result = await res.json();
      alert(result.error || 'Gagal menambahkan produk');
    }
  } catch (error) {
    alert('Terjadi kesalahan');
  }
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
