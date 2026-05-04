const API_BASE = '';

const statusMap = {
    'PENDING': { text: '待确认', class: 'status-pending' },
    'PURCHASING': { text: '采购中', class: 'status-purchasing' },
    'DELIVERING': { text: '分发中', class: 'status-delivering' },
    'DELIVERED': { text: '已送达', class: 'status-delivered' },
    'COMPLETED': { text: '已领取', class: 'status-completed' }
};

const paymentMap = {
    'UNPAID': { text: '未付', class: 'payment-unpaid' },
    'PAID': { text: '已付', class: 'payment-paid' }
};

let currentPage = 'orders';
let orders = [];
let packages = [];
let selectedOrders = new Set();

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    loadOrders();
    loadPackages();
    initEventListeners();
});

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            switchPage(page);
        });
    });
}

function switchPage(page) {
    currentPage = page;
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === page);
    });
    
    document.querySelectorAll('.page').forEach(p => {
        p.classList.toggle('active', p.id === `page-${page}`);
    });
    
    if (page === 'summary') {
        loadSummary();
    } else if (page === 'packages') {
        loadPackages();
    }
}

function initEventListeners() {
    document.getElementById('search-btn-orders').addEventListener('click', searchOrders);
    document.getElementById('search-phone-orders').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchOrders();
    });
    document.getElementById('filter-status').addEventListener('change', searchOrders);
    
    document.getElementById('select-all-orders').addEventListener('change', toggleSelectAll);
    document.getElementById('batch-status-btn').addEventListener('click', showBatchStatusModal);
    document.getElementById('batch-status-confirm').addEventListener('click', confirmBatchStatus);
    
    document.getElementById('btn-add-package').addEventListener('click', showAddPackageModal);
    document.getElementById('package-modal-close').addEventListener('click', closePackageModal);
    document.getElementById('package-form').addEventListener('submit', submitPackageForm);
    
    document.getElementById('btn-verify-code').addEventListener('click', verifyByCode);
    document.getElementById('verify-code-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') verifyByCode();
    });
    
    document.getElementById('order-detail-close').addEventListener('click', closeOrderDetailModal);
    
    document.getElementById('modal-close').addEventListener('click', closeBatchStatusModal);
}

async function loadOrders() {
    try {
        const response = await fetch(`${API_BASE}/api/orders`);
        const result = await response.json();
        
        if (result.success) {
            orders = result.data;
            renderOrders(orders);
            updateStats();
        } else {
            showToast('加载订单失败', 'error');
        }
    } catch (error) {
        console.error('Error loading orders:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function searchOrders() {
    const phone = document.getElementById('search-phone-orders').value.trim();
    const status = document.getElementById('filter-status').value;
    
    let filtered = [...orders];
    
    if (phone) {
        filtered = filtered.filter(o => o.phone.includes(phone));
    }
    
    if (status) {
        filtered = filtered.filter(o => o.order_status === status);
    }
    
    renderOrders(filtered);
}

function renderOrders(orderList) {
    const container = document.getElementById('orders-table-body');
    const selectAll = document.getElementById('select-all-orders');
    
    selectedOrders.clear();
    selectAll.checked = false;
    
    if (orderList.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="10">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">📋</div>
                        <h3>暂无订单</h3>
                        <p>等待居民下单</p>
                    </div>
                </td>
            </tr>
        `;
        updateBatchActions();
        return;
    }
    
    container.innerHTML = orderList.map(order => {
        const status = statusMap[order.order_status] || statusMap['PENDING'];
        const payment = paymentMap[order.payment_status] || paymentMap['UNPAID'];
        
        return `
            <tr data-id="${order.id}">
                <td class="checkbox-col">
                    <input type="checkbox" class="order-checkbox" value="${order.id}" 
                           onchange="toggleOrderSelect(${order.id}, this.checked)">
                </td>
                <td>${order.order_no}</td>
                <td>${order.resident_name}</td>
                <td>${order.building}栋${order.room}室</td>
                <td>${order.phone}</td>
                <td>${order.package_name} × ${order.quantity}</td>
                <td><span class="status-badge ${status.class}">${status.text}</span></td>
                <td><span class="payment-badge ${payment.class}">${payment.text}</span></td>
                <td style="color: #ff6b6b; font-weight: 600;">¥${order.total_price.toFixed(2)}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-secondary" onclick="viewOrderDetail(${order.id})">详情</button>
                        <button class="btn btn-sm btn-primary" onclick="showUpdateStatusModal(${order.id})">状态</button>
                        <button class="btn btn-sm ${order.payment_status === 'PAID' ? 'btn-secondary' : 'btn-success'}" 
                                onclick="togglePaymentStatus(${order.id})">
                            ${order.payment_status === 'PAID' ? '取消' : '标记已付'}
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
    
    updateBatchActions();
}

function toggleOrderSelect(orderId, checked) {
    if (checked) {
        selectedOrders.add(orderId);
    } else {
        selectedOrders.delete(orderId);
    }
    
    const selectAll = document.getElementById('select-all-orders');
    const checkboxes = document.querySelectorAll('.order-checkbox');
    selectAll.checked = checkboxes.length > 0 && selectedOrders.size === checkboxes.length;
    
    updateBatchActions();
}

function toggleSelectAll() {
    const selectAll = document.getElementById('select-all-orders');
    const checkboxes = document.querySelectorAll('.order-checkbox');
    
    checkboxes.forEach(cb => {
        cb.checked = selectAll.checked;
        const orderId = parseInt(cb.value);
        if (selectAll.checked) {
            selectedOrders.add(orderId);
        } else {
            selectedOrders.delete(orderId);
        }
    });
    
    updateBatchActions();
}

function updateBatchActions() {
    const container = document.getElementById('batch-actions');
    const count = selectedOrders.size;
    
    if (count > 0) {
        container.innerHTML = `
            <span class="info">已选择 <strong>${count}</strong> 个订单</span>
            <select id="batch-status-select" class="select-field">
                <option value="">选择状态</option>
                <option value="PURCHASING">采购中</option>
                <option value="DELIVERING">分发中</option>
                <option value="DELIVERED">已送达</option>
            </select>
            <button class="btn btn-primary btn-sm" id="batch-status-btn">批量更新状态</button>
            <button class="btn btn-secondary btn-sm" onclick="clearSelection()">取消选择</button>
        `;
        
        document.getElementById('batch-status-btn').addEventListener('click', showBatchStatusModal);
    } else {
        container.innerHTML = '';
    }
}

function clearSelection() {
    selectedOrders.clear();
    document.getElementById('select-all-orders').checked = false;
    document.querySelectorAll('.order-checkbox').forEach(cb => cb.checked = false);
    updateBatchActions();
}

function updateStats() {
    const stats = {
        total: orders.length,
        pending: orders.filter(o => o.order_status === 'PENDING').length,
        purchasing: orders.filter(o => o.order_status === 'PURCHASING' || o.order_status === 'DELIVERING').length,
        completed: orders.filter(o => o.order_status === 'COMPLETED').length,
        totalAmount: orders.reduce((sum, o) => sum + o.total_price, 0)
    };
    
    const statsContainer = document.querySelector('.summary-stats');
    if (statsContainer) {
        statsContainer.innerHTML = `
            <div class="stat-card primary">
                <div class="icon">📋</div>
                <div class="info">
                    <div class="label">总订单数</div>
                    <div class="value">${stats.total}</div>
                </div>
            </div>
            <div class="stat-card warning">
                <div class="icon">⏳</div>
                <div class="info">
                    <div class="label">待确认</div>
                    <div class="value">${stats.pending}</div>
                </div>
            </div>
            <div class="stat-card success">
                <div class="icon">🚚</div>
                <div class="info">
                    <div class="label">配送中</div>
                    <div class="value">${stats.purchasing}</div>
                </div>
            </div>
            <div class="stat-card danger">
                <div class="icon">✅</div>
                <div class="info">
                    <div class="label">已完成</div>
                    <div class="value">${stats.completed}</div>
                </div>
            </div>
        `;
    }
}

async function viewOrderDetail(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const status = statusMap[order.order_status] || statusMap['PENDING'];
    const payment = paymentMap[order.payment_status] || paymentMap['UNPAID'];
    
    document.getElementById('detail-order-no').textContent = order.order_no;
    document.getElementById('detail-status').textContent = status.text;
    document.getElementById('detail-status').className = `status-badge ${status.class}`;
    document.getElementById('detail-package').textContent = order.package_name;
    document.getElementById('detail-quantity').textContent = order.quantity + ' 份';
    document.getElementById('detail-name').textContent = order.resident_name;
    document.getElementById('detail-building').textContent = order.building + '栋';
    document.getElementById('detail-room').textContent = order.room + '室';
    document.getElementById('detail-phone').textContent = order.phone;
    document.getElementById('detail-payment').textContent = payment.text;
    document.getElementById('detail-payment').className = `payment-badge ${payment.class}`;
    document.getElementById('detail-amount').textContent = '¥' + order.total_price.toFixed(2);
    document.getElementById('detail-create-time').textContent = order.created_at;
    document.getElementById('detail-update-time').textContent = order.updated_at || '-';
    
    if (order.verification_code) {
        document.getElementById('detail-verification').textContent = order.verification_code;
        document.getElementById('detail-verification-row').style.display = 'flex';
    } else {
        document.getElementById('detail-verification-row').style.display = 'none';
    }
    
    if (order.remarks) {
        document.getElementById('detail-remarks').textContent = order.remarks;
        document.getElementById('detail-remarks-row').style.display = 'flex';
    } else {
        document.getElementById('detail-remarks-row').style.display = 'none';
    }
    
    document.getElementById('order-detail-modal').classList.add('active');
}

function closeOrderDetailModal() {
    document.getElementById('order-detail-modal').classList.remove('active');
}

function showUpdateStatusModal(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    document.getElementById('update-status-order-id').value = orderId;
    document.getElementById('update-status-order-no').textContent = order.order_no;
    document.getElementById('update-status-current').textContent = statusMap[order.order_status].text;
    document.getElementById('update-status-select').value = order.order_status;
    
    document.getElementById('update-status-modal').classList.add('active');
}

function closeUpdateStatusModal() {
    document.getElementById('update-status-modal').classList.remove('active');
}

async function confirmUpdateStatus() {
    const orderId = parseInt(document.getElementById('update-status-order-id').value);
    const newStatus = document.getElementById('update-status-select').value;
    
    try {
        const response = await fetch(`${API_BASE}/api/orders/${orderId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast('状态更新成功', 'success');
            closeUpdateStatusModal();
            loadOrders();
        } else {
            showToast(result.message || '更新失败', 'error');
        }
    } catch (error) {
        console.error('Error updating status:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

async function togglePaymentStatus(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const newStatus = order.payment_status === 'PAID' ? 'UNPAID' : 'PAID';
    
    try {
        const response = await fetch(`${API_BASE}/api/orders/${orderId}/payment`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast('支付状态更新成功', 'success');
            loadOrders();
        } else {
            showToast(result.message || '更新失败', 'error');
        }
    } catch (error) {
        console.error('Error updating payment:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function showBatchStatusModal() {
    const statusSelect = document.getElementById('batch-status-select');
    if (!statusSelect.value) {
        showToast('请选择要更新的状态', 'error');
        return;
    }
    
    document.getElementById('batch-status-confirm-value').value = statusSelect.value;
    document.getElementById('batch-status-count').textContent = selectedOrders.size;
    document.getElementById('batch-status-text').textContent = statusMap[statusSelect.value].text;
    
    document.getElementById('batch-status-modal').classList.add('active');
}

function closeBatchStatusModal() {
    document.getElementById('batch-status-modal').classList.remove('active');
}

async function confirmBatchStatus() {
    const newStatus = document.getElementById('batch-status-confirm-value').value;
    const orderIds = Array.from(selectedOrders);
    
    try {
        const response = await fetch(`${API_BASE}/api/orders/batch-status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                order_ids: orderIds,
                status: newStatus
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast(result.message, 'success');
            closeBatchStatusModal();
            clearSelection();
            loadOrders();
        } else {
            showToast(result.message || '更新失败', 'error');
        }
    } catch (error) {
        console.error('Error updating batch status:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

async function loadSummary() {
    try {
        const response = await fetch(`${API_BASE}/api/orders/summary`);
        const result = await response.json();
        
        if (result.success) {
            renderSummary(result.data);
        } else {
            showToast('加载汇总失败', 'error');
        }
    } catch (error) {
        console.error('Error loading summary:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderSummary(data) {
    const container = document.getElementById('summary-table-body');
    
    if (data.items.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">📊</div>
                        <h3>暂无待采购订单</h3>
                        <p>所有订单已完成采购和配送</p>
                    </div>
                </td>
            </tr>
        `;
        document.getElementById('summary-total').innerHTML = `
            <span>汇总统计</span>
            <span>待采购订单：0 个</span>
        `;
        return;
    }
    
    container.innerHTML = data.items.map((item, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${item.package_name}</td>
            <td>¥${item.price.toFixed(2)}</td>
            <td>${item.order_count} 单</td>
            <td>${item.total_quantity} 份</td>
            <td style="color: #ff6b6b; font-weight: 600;">¥${item.total_amount.toFixed(2)}</td>
        </tr>
    `).join('');
    
    document.getElementById('summary-total').innerHTML = `
        <span>合计</span>
        <span>
            <strong>${data.total_orders}</strong> 个订单，
            <strong style="color: #ff6b6b; font-size: 1.2rem;">¥${data.total_amount.toFixed(2)}</strong>
        </span>
    `;
}

async function loadPackages() {
    try {
        const response = await fetch(`${API_BASE}/api/packages`);
        const result = await response.json();
        
        if (result.success) {
            packages = result.data;
            renderPackages(packages);
        } else {
            showToast('加载套餐失败', 'error');
        }
    } catch (error) {
        console.error('Error loading packages:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderPackages(packageList) {
    const container = document.getElementById('packages-table-body');
    
    if (packageList.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">📦</div>
                        <h3>暂无套餐</h3>
                        <p>点击"添加套餐"创建新的物资套餐</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    container.innerHTML = packageList.map((pkg, index) => `
        <tr data-id="${pkg.id}">
            <td>${index + 1}</td>
            <td>
                <img src="${pkg.image_url || ''}" alt="${pkg.name}" class="package-image-small"
                     onerror="this.style.display='none'">
            </td>
            <td>${pkg.name}</td>
            <td>${pkg.category}</td>
            <td style="color: #ff6b6b; font-weight: 600;">¥${pkg.price.toFixed(2)}</td>
            <td>
                <span class="status-badge ${pkg.is_active ? 'status-purchasing' : 'status-completed'}">
                    ${pkg.is_active ? '上架中' : '已下架'}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-primary" onclick="editPackage(${pkg.id})">编辑</button>
                    <button class="btn btn-sm ${pkg.is_active ? 'btn-danger' : 'btn-success'}" 
                            onclick="togglePackageStatus(${pkg.id})">
                        ${pkg.is_active ? '下架' : '上架'}
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function showAddPackageModal() {
    document.getElementById('package-modal-title').textContent = '添加套餐';
    document.getElementById('package-form').reset();
    document.getElementById('package-id').value = '';
    document.getElementById('package-active').checked = true;
    document.getElementById('package-modal').classList.add('active');
}

function editPackage(packageId) {
    const pkg = packages.find(p => p.id === packageId);
    if (!pkg) return;
    
    document.getElementById('package-modal-title').textContent = '编辑套餐';
    document.getElementById('package-id').value = pkg.id;
    document.getElementById('package-name').value = pkg.name;
    document.getElementById('package-category').value = pkg.category;
    document.getElementById('package-price').value = pkg.price;
    document.getElementById('package-description').value = pkg.description;
    document.getElementById('package-image').value = pkg.image_url || '';
    document.getElementById('package-active').checked = pkg.is_active;
    
    document.getElementById('package-modal').classList.add('active');
}

function closePackageModal() {
    document.getElementById('package-modal').classList.remove('active');
}

async function submitPackageForm(e) {
    e.preventDefault();
    
    const packageId = document.getElementById('package-id').value;
    const data = {
        name: document.getElementById('package-name').value.trim(),
        category: document.getElementById('package-category').value,
        price: parseFloat(document.getElementById('package-price').value),
        description: document.getElementById('package-description').value.trim(),
        image_url: document.getElementById('package-image').value.trim() || null,
        is_active: document.getElementById('package-active').checked
    };
    
    try {
        let response;
        if (packageId) {
            response = await fetch(`${API_BASE}/api/packages/${packageId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        } else {
            response = await fetch(`${API_BASE}/api/packages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        }
        
        const result = await response.json();
        
        if (result.success) {
            showToast(packageId ? '套餐更新成功' : '套餐添加成功', 'success');
            closePackageModal();
            loadPackages();
        } else {
            showToast(result.message || '操作失败', 'error');
        }
    } catch (error) {
        console.error('Error submitting package:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

async function togglePackageStatus(packageId) {
    const pkg = packages.find(p => p.id === packageId);
    if (!pkg) return;
    
    try {
        const response = await fetch(`${API_BASE}/api/packages/${packageId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: !pkg.is_active })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast(pkg.is_active ? '套餐已下架' : '套餐已上架', 'success');
            loadPackages();
        } else {
            showToast(result.message || '操作失败', 'error');
        }
    } catch (error) {
        console.error('Error toggling package status:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

async function verifyByCode() {
    const code = document.getElementById('verify-code-input').value.trim();
    const resultDiv = document.getElementById('verify-result');
    
    if (!code) {
        showToast('请输入核销码', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/orders/verify-by-code`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
        });
        
        const result = await response.json();
        
        if (result.success) {
            resultDiv.className = 'verification-result success';
            resultDiv.innerHTML = `
                <h4>✅ 核销成功</h4>
                <p>订单号：${result.data.order_no}</p>
                <p>居民：${result.data.resident_name}</p>
                <p>地址：${result.data.building}栋${result.data.room}室</p>
                <p>套餐：${result.data.package_name} × ${result.data.quantity}</p>
                <p>金额：¥${result.data.total_price.toFixed(2)}</p>
            `;
            showToast('核销成功', 'success');
            document.getElementById('verify-code-input').value = '';
            loadOrders();
        } else {
            resultDiv.className = 'verification-result error';
            resultDiv.innerHTML = `
                <h4>❌ 核销失败</h4>
                <p>${result.message}</p>
            `;
            showToast(result.message, 'error');
        }
    } catch (error) {
        console.error('Error verifying code:', error);
        resultDiv.className = 'verification-result error';
        resultDiv.innerHTML = `
            <h4>❌ 核销失败</h4>
            <p>网络错误，请稍后重试</p>
        `;
        showToast('网络错误，请稍后重试', 'error');
    }
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

let stockList = [];
let statisticsData = [];
let restockSuggestions = [];

function switchPage(page) {
    currentPage = page;
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === page);
    });
    
    document.querySelectorAll('.page').forEach(p => {
        p.classList.toggle('active', p.id === `page-${page}`);
    });
    
    if (page === 'summary') {
        loadSummary();
    } else if (page === 'packages') {
        loadPackages();
    } else if (page === 'stock') {
        loadStockList();
    } else if (page === 'statistics') {
        loadBuildingsForStats();
        loadStatistics();
    } else if (page === 'restock') {
        loadRestockSuggestions();
    }
}

async function loadStockList() {
    try {
        const response = await fetch(`${API_BASE}/api/packages`);
        const result = await response.json();
        
        if (result.success) {
            stockList = result.data;
            renderStockList(stockList);
        } else {
            showToast('加载库存失败', 'error');
        }
    } catch (error) {
        console.error('Error loading stock:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderStockList(list) {
    const container = document.getElementById('stock-table-body');
    if (!container) return;
    
    if (list.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">📈</div>
                        <h3>暂无库存数据</h3>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    container.innerHTML = list.map((pkg, index) => {
        let stockStatus = '正常';
        let stockClass = 'status-purchasing';
        
        if (pkg.stock_quantity === 0) {
            stockStatus = '已售罄';
            stockClass = 'status-completed';
        } else if (pkg.stock_quantity <= pkg.warning_stock) {
            stockStatus = '库存不足';
            stockClass = 'status-pending';
        }
        
        return `
            <tr data-id="${pkg.id}">
                <td>${index + 1}</td>
                <td>${pkg.name}</td>
                <td>${pkg.category}</td>
                <td style="font-weight: 600; ${pkg.stock_quantity <= pkg.warning_stock ? 'color: #ff6b6b;' : ''}">
                    ${pkg.stock_quantity}
                </td>
                <td>${pkg.max_stock || '-'}</td>
                <td>${pkg.warning_stock || '-'}</td>
                <td>
                    <span class="status-badge ${stockClass}">
                        ${stockStatus}
                    </span>
                </td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="showEditStockModal(${pkg.id})">编辑库存</button>
                </td>
            </tr>
        `;
    }).join('');
}

function showEditStockModal(packageId) {
    const pkg = stockList.find(p => p.id === packageId);
    if (!pkg) return;
    
    document.getElementById('stock-package-id').value = pkg.id;
    document.getElementById('stock-package-name').textContent = pkg.name;
    document.getElementById('stock-quantity').value = pkg.stock_quantity || 0;
    document.getElementById('stock-max').value = pkg.max_stock || 100;
    document.getElementById('stock-warning').value = pkg.warning_stock || 10;
    
    document.getElementById('stock-modal').classList.add('active');
}

function closeStockModal() {
    document.getElementById('stock-modal').classList.remove('active');
}

async function saveStock() {
    const packageId = parseInt(document.getElementById('stock-package-id').value);
    const stockQuantity = parseInt(document.getElementById('stock-quantity').value) || 0;
    const maxStock = parseInt(document.getElementById('stock-max').value) || 100;
    const warningStock = parseInt(document.getElementById('stock-warning').value) || 10;
    
    try {
        const response = await fetch(`${API_BASE}/api/packages/${packageId}/stock`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                stock_quantity: stockQuantity,
                max_stock: maxStock,
                warning_stock: warningStock
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast('库存更新成功', 'success');
            closeStockModal();
            loadStockList();
            loadPackages();
        } else {
            showToast(result.message || '更新失败', 'error');
        }
    } catch (error) {
        console.error('Error saving stock:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

async function loadBuildingsForStats() {
    try {
        const response = await fetch(`${API_BASE}/api/buildings`);
        const result = await response.json();
        
        if (result.success && result.data) {
            const select = document.getElementById('stats-building');
            if (select) {
                select.innerHTML = '<option value="">全部楼栋</option>' +
                    result.data.map(b => `<option value="${b.building_no}">${b.building_no}栋 - ${b.name}</option>`).join('');
            }
        }
    } catch (error) {
        console.error('Error loading buildings:', error);
    }
}

async function loadStatistics() {
    const startDate = document.getElementById('stats-start-date')?.value || '';
    const endDate = document.getElementById('stats-end-date')?.value || '';
    const building = document.getElementById('stats-building')?.value || '';
    
    let url = `${API_BASE}/api/statistics/consumption`;
    const params = [];
    if (startDate) params.push(`start_date=${startDate}`);
    if (endDate) params.push(`end_date=${endDate}`);
    if (building) params.push(`building=${building}`);
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    try {
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            statisticsData = result.data;
            renderStatistics(statisticsData);
        } else {
            showToast('加载统计失败', 'error');
        }
    } catch (error) {
        console.error('Error loading statistics:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderStatistics(data) {
    const container = document.getElementById('statistics-table-body');
    if (!container) return;
    
    if (!data || data.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">📉</div>
                        <h3>暂无统计数据</h3>
                        <p>等待订单完成后会产生消耗量统计</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    container.innerHTML = data.map((item, index) => `
        <tr>
            <td>${item.consumption_date || '-'}</td>
            <td>${item.building ? item.building + '栋' : '-'}</td>
            <td>${item.package_name || '-'}</td>
            <td style="text-align: center; font-weight: 600;">${item.total_quantity}</td>
            <td style="color: #ff6b6b; font-weight: 600;">¥${item.total_amount.toFixed(2)}</td>
        </tr>
    `).join('');
}

function exportStatisticsCSV() {
    const startDate = document.getElementById('stats-start-date')?.value || '';
    const endDate = document.getElementById('stats-end-date')?.value || '';
    const building = document.getElementById('stats-building')?.value || '';
    
    let url = `${API_BASE}/api/statistics/export`;
    const params = [];
    if (startDate) params.push(`start_date=${startDate}`);
    if (endDate) params.push(`end_date=${endDate}`);
    if (building) params.push(`building=${building}`);
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    window.location.href = url;
    showToast('正在导出...', 'success');
}

async function loadRestockSuggestions() {
    try {
        const response = await fetch(`${API_BASE}/api/restock/suggestions`);
        const result = await response.json();
        
        if (result.success) {
            restockSuggestions = result.data;
            renderRestockSuggestions(restockSuggestions);
        } else {
            showToast('加载补货建议失败', 'error');
        }
    } catch (error) {
        console.error('Error loading restock suggestions:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderRestockSuggestions(data) {
    const container = document.getElementById('restock-table-body');
    if (!container) return;
    
    if (!data || data.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="7">
                    <div class="empty-state" style="padding: 30px;">
                        <div class="icon">🛒</div>
                        <h3>暂无补货建议</h3>
                        <p>所有物资库存充足，无需补货</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    container.innerHTML = data.map((item, index) => {
        const suggestQty = parseInt(item.suggested_quantity) || 0;
        let needRestock = suggestQty > 0;
        
        return `
            <tr data-id="${item.package_id}">
                <td>${index + 1}</td>
                <td>${item.package_name || '-'}</td>
                <td>${item.category || '-'}</td>
                <td style="${item.current_stock <= (item.warning_stock || 10) ? 'color: #ff6b6b; font-weight: 600;' : ''}">
                    ${item.current_stock}
                </td>
                <td>${item.avg_7day_consumption ? item.avg_7day_consumption.toFixed(1) : '0'}</td>
                <td style="font-weight: 600; ${needRestock ? 'color: #ff6b6b;' : 'color: #28a745;'}">
                    ${needRestock ? suggestQty : '无需补货'}
                </td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="showEditStockModal(${item.package_id})">
                        ${needRestock ? '补货' : '查看库存'}
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    loadOrders();
    loadPackages();
    initEventListeners();
});
