const API_BASE = '';

const statusMap = {
    'PENDING': { text: '待确认', class: 'pending' },
    'PURCHASING': { text: '采购中', class: 'purchasing' },
    'DELIVERING': { text: '分发中', class: 'delivering' },
    'DELIVERED': { text: '已送达', class: 'delivered' },
    'COMPLETED': { text: '已领取', class: 'completed' }
};

let currentLeader = null;
let currentPage = 'summary';
let orders = [];
let summaryData = null;

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    checkLoginStatus();
    initEventListeners();
});

function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-nav button');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            switchTab(tab);
        });
    });
}

function switchTab(tab) {
    currentPage = tab;
    
    document.querySelectorAll('.tab-nav button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    
    document.querySelectorAll('.page').forEach(page => {
        page.classList.toggle('active', page.id === `page-${tab}`);
    });
    
    if (currentLeader) {
        if (tab === 'summary') {
            loadSummary();
        } else if (tab === 'orders') {
            loadOrders();
        }
    }
}

function checkLoginStatus() {
    const savedLeader = localStorage.getItem('leader');
    if (savedLeader) {
        try {
            currentLeader = JSON.parse(savedLeader);
            showMainContent();
            loadSummary();
        } catch (e) {
            showLoginPage();
        }
    } else {
        showLoginPage();
    }
}

function showLoginPage() {
    document.getElementById('page-login').classList.add('active');
    document.getElementById('page-summary').classList.remove('active');
    document.getElementById('page-orders').classList.remove('active');
    document.querySelector('.tab-nav').style.display = 'none';
}

function showMainContent() {
    document.getElementById('page-login').classList.remove('active');
    document.getElementById('page-summary').classList.add('active');
    document.querySelector('.tab-nav').style.display = 'flex';
    
    if (currentLeader) {
        document.getElementById('building-display-name').textContent = currentLeader.name;
        document.getElementById('building-display-no').textContent = currentLeader.building_no + '栋';
    }
}

function initEventListeners() {
    const loginBtn = document.getElementById('btn-login');
    if (loginBtn) {
        loginBtn.addEventListener('click', handleLogin);
    }
    
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    const statusFilterBtns = document.querySelectorAll('.filter-bar button');
    statusFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            statusFilterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            filterOrders(btn.dataset.status);
        });
    });
    
    const modalClose = document.getElementById('modal-close');
    if (modalClose) {
        modalClose.addEventListener('click', closeStatusModal);
    }
    
    const statusConfirm = document.getElementById('btn-status-confirm');
    if (statusConfirm) {
        statusConfirm.addEventListener('click', confirmUpdateStatus);
    }
}

async function handleLogin() {
    const phone = document.getElementById('login-phone').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!phone || !password) {
        showToast('请输入手机号和密码', 'error');
        return;
    }
    
    const loginBtn = document.getElementById('btn-login');
    loginBtn.disabled = true;
    loginBtn.textContent = '登录中...';
    
    try {
        const response = await fetch(`${API_BASE}/api/leaders/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                phone: phone,
                password: password
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            currentLeader = result.data;
            localStorage.setItem('leader', JSON.stringify(currentLeader));
            showToast('登录成功', 'success');
            showMainContent();
            loadSummary();
        } else {
            showToast(result.message || '登录失败', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('网络错误，请稍后重试', 'error');
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = '登录';
    }
}

function handleLogout() {
    currentLeader = null;
    localStorage.removeItem('leader');
    showLoginPage();
    document.getElementById('login-phone').value = '';
    document.getElementById('login-password').value = '';
    showToast('已退出登录', 'success');
}

async function loadSummary() {
    if (!currentLeader) return;
    
    try {
        const response = await fetch(`${API_BASE}/api/leaders/${currentLeader.id}/summary`);
        const result = await response.json();
        
        if (result.success) {
            summaryData = result.data;
            renderSummary();
        }
    } catch (error) {
        console.error('Error loading summary:', error);
        showToast('加载汇总失败', 'error');
    }
}

function renderSummary() {
    if (!summaryData) return;
    
    const { items, total_orders, total_amount } = summaryData;
    
    const pendingCount = orders.filter(o => o.order_status === 'PENDING').length;
    const deliveringCount = orders.filter(o => o.order_status === 'DELIVERING').length;
    const completedCount = orders.filter(o => o.order_status === 'COMPLETED').length;
    
    const statsContainer = document.querySelector('.stats-grid');
    if (statsContainer) {
        statsContainer.innerHTML = `
            <div class="stat-card">
                <div class="stat-value">${total_orders}</div>
                <div class="stat-label">待处理订单</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${deliveringCount}</div>
                <div class="stat-label">分发中</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${pendingCount}</div>
                <div class="stat-label">待确认</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${completedCount}</div>
                <div class="stat-label">已完成</div>
            </div>
        `;
    }
    
    const tableBody = document.getElementById('summary-table-body');
    if (tableBody) {
        if (items.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="4">
                        <div class="empty-state" style="padding: 20px;">
                            <div class="icon">📦</div>
                            <h3>暂无待处理订单</h3>
                        </div>
                    </td>
                </tr>
            `;
        } else {
            tableBody.innerHTML = items.map((item, index) => `
                <tr>
                    <td class="package-name">${item.package_name}</td>
                    <td>¥${item.price.toFixed(2)}</td>
                    <td class="quantity">${item.total_quantity}份</td>
                    <td class="amount">¥${item.total_amount.toFixed(2)}</td>
                </tr>
            `).join('');
        }
    }
    
    const totalDisplay = document.getElementById('summary-total');
    if (totalDisplay) {
        totalDisplay.innerHTML = `
            <span class="total-label">合计</span>
            <span class="total-value">${total_orders} 单 / ¥${total_amount.toFixed(2)}</span>
        `;
    }
}

async function loadOrders(status = '') {
    if (!currentLeader) return;
    
    let url = `${API_BASE}/api/leaders/${currentLeader.id}/orders`;
    if (status) {
        url += `?status=${status}`;
    }
    
    try {
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            orders = result.data.orders;
            renderOrders(orders);
            if (currentPage === 'summary') {
                renderSummary();
            }
        }
    } catch (error) {
        console.error('Error loading orders:', error);
        showToast('加载订单失败', 'error');
    }
}

function filterOrders(status) {
    if (status) {
        renderOrders(orders.filter(o => o.order_status === status));
    } else {
        renderOrders(orders);
    }
}

function renderOrders(orderList) {
    const container = document.getElementById('orders-list');
    if (!container) return;
    
    if (orderList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📋</div>
                <h3>暂无订单</h3>
                <p>等待居民下单</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = orderList.map(order => {
        const status = statusMap[order.order_status] || statusMap['PENDING'];
        
        return `
            <div class="order-card" data-id="${order.id}">
                <div class="order-header">
                    <span class="order-no">${order.order_no}</span>
                    <span class="order-status ${status.class}">${status.text}</span>
                </div>
                <div class="order-content">
                    <div class="order-package-name">${order.package_name}</div>
                    <div class="order-quantity">数量: ${order.quantity} 份 / ¥${order.total_price.toFixed(2)}</div>
                </div>
                <div class="order-info">
                    <div><span>收货人:</span> ${order.resident_name}</div>
                    <div><span>房号:</span> ${order.room}室</div>
                    <div><span>电话:</span> ${order.phone}</div>
                    <div><span>下单时间:</span> ${order.created_at}</div>
                </div>
                <div class="order-footer">
                    <span class="order-total">${order.total_price.toFixed(2)}</span>
                    <div class="order-actions">
                        ${order.order_status !== 'COMPLETED' ? 
                            `<button class="btn-action btn-primary" onclick="showUpdateStatusModal(${order.id}, '${order.order_status}')">更新状态</button>` : 
                            `<button class="btn-action btn-secondary" disabled>已完成</button>`
                        }
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function showUpdateStatusModal(orderId, currentStatus) {
    document.getElementById('update-status-order-id').value = orderId;
    
    const select = document.getElementById('update-status-select');
    select.innerHTML = '';
    
    const statusOptions = [
        { value: 'PENDING', text: '待确认' },
        { value: 'PURCHASING', text: '采购中' },
        { value: 'DELIVERING', text: '分发中' },
        { value: 'DELIVERED', text: '已送达' },
        { value: 'COMPLETED', text: '已领取' }
    ];
    
    select.innerHTML = statusOptions.map(opt => 
        `<option value="${opt.value}" ${opt.value === currentStatus ? 'selected' : ''}>${opt.text}</option>`
    ).join('');
    
    document.getElementById('status-modal').classList.add('active');
}

function closeStatusModal() {
    document.getElementById('status-modal').classList.remove('active');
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
            closeStatusModal();
            loadOrders();
            if (currentPage === 'summary') {
                loadSummary();
            }
        } else {
            showToast(result.message || '更新失败', 'error');
        }
    } catch (error) {
        console.error('Error updating status:', error);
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
