const API_BASE = '';

const statusMap = {
    'PENDING': { text: '待确认', class: 'pending' },
    'PURCHASING': { text: '采购中', class: 'purchasing' },
    'DELIVERING': { text: '分发中', class: 'delivering' },
    'DELIVERED': { text: '已送达', class: 'delivered' },
    'COMPLETED': { text: '已领取', class: 'completed' }
};

const paymentMap = {
    'UNPAID': { text: '未付', class: 'unpaid' },
    'PAID': { text: '已付', class: 'paid' }
};

const statusOrder = ['PENDING', 'PURCHASING', 'DELIVERING', 'DELIVERED', 'COMPLETED'];

let currentPage = 'packages';
let packages = [];
let orders = [];
let buildings = [];
let selectedPackage = null;
let orderQuantity = 1;

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    loadPackages();
    loadBuildings();
    initSearchForm();
    initOrderForm();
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
    
    if (tab === 'orders') {
        const savedPhone = localStorage.getItem('userPhone');
        if (savedPhone) {
            document.getElementById('search-phone').value = savedPhone;
            searchOrders();
        }
    }
}

async function loadBuildings() {
    try {
        const response = await fetch(`${API_BASE}/api/buildings`);
        const result = await response.json();
        
        if (result.success) {
            buildings = result.data;
            initBuildingSelect();
        }
    } catch (error) {
        console.error('Error loading buildings:', error);
    }
}

function initBuildingSelect() {
    const select = document.getElementById('form-building');
    if (!select) return;
    
    let html = '<option value="">请选择楼栋</option>';
    buildings.forEach(b => {
        html += `<option value="${b.building_no}">${b.building_name || b.building_no + '栋'}</option>`;
    });
    select.innerHTML = html;
    
    const savedBuilding = localStorage.getItem('userBuilding');
    if (savedBuilding) {
        select.value = savedBuilding;
    }
}

async function loadPackages() {
    try {
        const response = await fetch(`${API_BASE}/api/packages`);
        const result = await response.json();
        
        if (result.success) {
            packages = result.data;
            renderPackages(packages);
            initCategoryFilter();
        } else {
            showToast('加载套餐失败', 'error');
        }
    } catch (error) {
        console.error('Error loading packages:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderPackages(packageList) {
    const container = document.getElementById('package-list');
    
    if (packageList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📦</div>
                <h3>暂无物资套餐</h3>
                <p>请稍后再来查看</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = packageList.map(pkg => {
        const stockStatus = getStockStatus(pkg);
        
        return `
        <div class="package-card" data-id="${pkg.id}">
            <img src="${pkg.image_url || 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect fill=%22%23f0f0f0%22 width=%22100%22 height=%22100%22/><text x=%2250%22 y=%2255%22 text-anchor=%22middle%22 font-size=%2214%22 fill=%22%23999%22>暂无图片</text></svg>'}" 
                 alt="${pkg.name}" class="package-image" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect fill=%22%23f0f0f0%22 width=%22100%22 height=%22100%22/><text x=%2250%22 y=%2255%22 text-anchor=%22middle%22 font-size=%2214%22 fill=%22%23999%22>暂无图片</text></svg>'">
            <div class="package-info">
                <div class="package-header">
                    <h3 class="package-name">${pkg.name}</h3>
                    <span class="package-category">${pkg.category}</span>
                </div>
                <p class="package-description">${pkg.description}</p>
                <div class="package-stock ${stockStatus.class}">
                    ${stockStatus.icon} ${stockStatus.text}
                </div>
                <div class="package-footer">
                    <span class="package-price">${pkg.price.toFixed(2)}</span>
                    <button class="btn-order ${stockStatus.disabled ? 'disabled' : ''}" 
                            onclick="${stockStatus.disabled ? '' : `openOrderForm(${pkg.id})`}"
                            ${stockStatus.disabled ? 'disabled' : ''}>
                        ${stockStatus.buttonText}
                    </button>
                </div>
            </div>
        </div>
    `;
    }).join('');
}

function getStockStatus(pkg) {
    if (pkg.is_out_of_stock || pkg.stock_quantity <= 0) {
        return {
            class: 'stock-out',
            icon: '🔴',
            text: '已售罄',
            disabled: true,
            buttonText: '已售罄'
        };
    } else if (pkg.is_low_stock) {
        return {
            class: 'stock-low',
            icon: '🟡',
            text: `仅剩 ${pkg.stock_quantity} 份`,
            disabled: false,
            buttonText: '立即下单'
        };
    } else {
        return {
            class: 'stock-normal',
            icon: '🟢',
            text: `库存充足 (${pkg.stock_quantity}份)`,
            disabled: false,
            buttonText: '立即下单'
        };
    }
}

function initCategoryFilter() {
    const categories = [...new Set(packages.map(p => p.category))];
    const container = document.getElementById('category-filter');
    
    let html = '<button class="active" data-category="">全部</button>';
    categories.forEach(cat => {
        html += `<button data-category="${cat}">${cat}</button>`;
    });
    container.innerHTML = html;
    
    container.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
            container.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const category = btn.dataset.category;
            if (category) {
                renderPackages(packages.filter(p => p.category === category));
            } else {
                renderPackages(packages);
            }
        });
    });
}

function initSearchForm() {
    const searchBtn = document.getElementById('search-btn');
    const phoneInput = document.getElementById('search-phone');
    
    searchBtn.addEventListener('click', searchOrders);
    phoneInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchOrders();
        }
    });
}

async function searchOrders() {
    const phone = document.getElementById('search-phone').value.trim();
    
    if (!phone) {
        showToast('请输入联系电话', 'error');
        return;
    }
    
    localStorage.setItem('userPhone', phone);
    
    try {
        const response = await fetch(`${API_BASE}/api/orders?phone=${phone}`);
        const result = await response.json();
        
        if (result.success) {
            orders = result.data;
            renderOrders(orders);
        } else {
            showToast('查询失败', 'error');
        }
    } catch (error) {
        console.error('Error searching orders:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function renderOrders(orderList) {
    const container = document.getElementById('order-list');
    
    if (orderList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📋</div>
                <h3>暂无订单</h3>
                <p>去物资列表下单吧</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = orderList.map(order => {
        const status = statusMap[order.order_status] || statusMap['PENDING'];
        const payment = paymentMap[order.payment_status] || paymentMap['UNPAID'];
        
        return `
            <div class="order-card" data-id="${order.id}">
                <div class="order-header">
                    <span class="order-no">订单号: ${order.order_no}</span>
                    <span class="order-status ${status.class}">${status.text}</span>
                </div>
                <div class="order-content">
                    <div>
                        <div class="order-package-name">${order.package_name}</div>
                        <div class="order-quantity">数量: ${order.quantity} 份</div>
                    </div>
                </div>
                <div class="order-info">
                    <div><span>收货人:</span> ${order.resident_name}</div>
                    <div><span>地址:</span> ${order.building}栋 ${order.room}室</div>
                    <div><span>电话:</span> ${order.phone}</div>
                    <div><span>下单时间:</span> ${order.created_at}</div>
                </div>
                <div class="order-footer">
                    <div>
                        <span class="order-total">${order.total_price.toFixed(2)}</span>
                        <span class="payment-status ${payment.class}" style="margin-left: 10px;">${payment.text}</span>
                    </div>
                    <div class="order-actions">
                        <button class="btn-action btn-secondary" onclick="viewOrderDetail(${order.id})">详情</button>
                        ${order.order_status !== 'COMPLETED' ? 
                            `<button class="btn-action btn-primary" onclick="showVerificationCode(${order.id})">核销码</button>` : 
                            ''
                        }
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function initOrderForm() {
    const modal = document.getElementById('order-form-modal');
    const backBtn = document.getElementById('btn-back-form');
    const minusBtn = document.getElementById('quantity-minus');
    const plusBtn = document.getElementById('quantity-plus');
    const quantityInput = document.getElementById('quantity-input');
    const submitBtn = document.getElementById('btn-submit-order');
    const buildingSelect = document.getElementById('form-building');
    
    backBtn.addEventListener('click', () => {
        modal.classList.remove('active');
    });
    
    minusBtn.addEventListener('click', () => {
        if (orderQuantity > 1) {
            orderQuantity--;
            quantityInput.value = orderQuantity;
            updateOrderTotal();
        }
    });
    
    plusBtn.addEventListener('click', () => {
        if (selectedPackage && orderQuantity < selectedPackage.stock_quantity) {
            orderQuantity++;
            quantityInput.value = orderQuantity;
            updateOrderTotal();
        } else if (selectedPackage && orderQuantity >= selectedPackage.stock_quantity) {
            showToast('库存不足', 'error');
        }
    });
    
    quantityInput.addEventListener('change', () => {
        let val = parseInt(quantityInput.value) || 1;
        val = Math.max(1, val);
        if (selectedPackage && val > selectedPackage.stock_quantity) {
            showToast('库存不足，最大可购买 ' + selectedPackage.stock_quantity + ' 份', 'error');
            val = selectedPackage.stock_quantity;
        }
        orderQuantity = val;
        quantityInput.value = orderQuantity;
        updateOrderTotal();
    });
    
    quantityInput.addEventListener('input', () => {
        let val = parseInt(quantityInput.value) || 1;
        val = Math.max(1, val);
        if (selectedPackage && val > selectedPackage.stock_quantity) {
            val = selectedPackage.stock_quantity;
        }
        orderQuantity = val;
        updateOrderTotal();
    });
    
    if (buildingSelect) {
        buildingSelect.addEventListener('change', () => {
            if (buildingSelect.value) {
                localStorage.setItem('userBuilding', buildingSelect.value);
            }
        });
    }
    
    submitBtn.addEventListener('click', submitOrder);
}

function openOrderForm(packageId) {
    const pkg = packages.find(p => p.id === packageId);
    if (!pkg) return;
    
    if (pkg.stock_quantity <= 0) {
        showToast('该套餐已售罄', 'error');
        return;
    }
    
    selectedPackage = pkg;
    orderQuantity = 1;
    
    document.getElementById('selected-package-name').textContent = pkg.name;
    document.getElementById('selected-package-desc').textContent = pkg.description;
    document.getElementById('selected-package-price').textContent = pkg.price.toFixed(2);
    document.getElementById('quantity-input').value = 1;
    
    document.getElementById('package-stock-info').textContent = `库存: ${pkg.stock_quantity} 份`;
    
    const savedPhone = localStorage.getItem('userPhone');
    if (savedPhone) {
        document.getElementById('form-phone').value = savedPhone;
    }
    
    if (buildings.length > 0) {
        initBuildingSelect();
    }
    
    updateOrderTotal();
    document.getElementById('order-form-modal').classList.add('active');
}

function updateOrderTotal() {
    if (!selectedPackage) return;
    
    const price = parseFloat(selectedPackage.price) || 0;
    const quantity = parseInt(orderQuantity) || 1;
    const total = price * quantity;
    document.getElementById('form-total').textContent = total.toFixed(2);
}

async function submitOrder() {
    const name = document.getElementById('form-name').value.trim();
    const building = document.getElementById('form-building').value;
    const room = document.getElementById('form-room').value.trim();
    const phone = document.getElementById('form-phone').value.trim();
    const remarks = document.getElementById('form-remarks').value.trim();
    
    if (!name || !building || !room || !phone) {
        showToast('请填写完整信息', 'error');
        return;
    }
    
    if (orderQuantity > selectedPackage.stock_quantity) {
        showToast('库存不足，最大可购买 ' + selectedPackage.stock_quantity + ' 份', 'error');
        return;
    }
    
    const submitBtn = document.getElementById('btn-submit-order');
    submitBtn.disabled = true;
    submitBtn.textContent = '提交中...';
    
    try {
        const response = await fetch(`${API_BASE}/api/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                resident_name: name,
                building: building,
                room: room,
                phone: phone,
                package_id: selectedPackage.id,
                quantity: orderQuantity,
                remarks: remarks
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            localStorage.setItem('userPhone', phone);
            localStorage.setItem('userBuilding', building);
            showToast('下单成功！', 'success');
            document.getElementById('order-form-modal').classList.remove('active');
            
            document.getElementById('form-name').value = '';
            document.getElementById('form-room').value = '';
            document.getElementById('form-remarks').value = '';
            
            loadPackages();
            
            setTimeout(() => {
                switchTab('orders');
                document.getElementById('search-phone').value = phone;
                searchOrders();
            }, 1000);
        } else {
            showToast(result.message || '下单失败', 'error');
        }
    } catch (error) {
        console.error('Error submitting order:', error);
        showToast('网络错误，请稍后重试', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '确认下单';
    }
}

async function showVerificationCode(orderId) {
    try {
        const response = await fetch(`${API_BASE}/api/orders/${orderId}/verify`, {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('verification-code-display').textContent = result.data.verification_code;
            document.getElementById('verification-modal').classList.add('active');
        } else {
            showToast(result.message || '获取核销码失败', 'error');
        }
    } catch (error) {
        console.error('Error getting verification code:', error);
        showToast('网络错误，请稍后重试', 'error');
    }
}

function closeVerificationModal() {
    document.getElementById('verification-modal').classList.remove('active');
}

function viewOrderDetail(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const status = statusMap[order.order_status] || statusMap['PENDING'];
    const payment = paymentMap[order.payment_status] || paymentMap['UNPAID'];
    
    const currentIndex = statusOrder.indexOf(order.order_status);
    let timelineHtml = '';
    
    for (let i = 0; i < statusOrder.length; i++) {
        const s = statusOrder[i];
        const isCompleted = i < currentIndex;
        const isCurrent = i === currentIndex;
        
        timelineHtml += `
            <div class="timeline-item ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}">
                <div class="dot"></div>
                <div class="status-text">${statusMap[s].text}</div>
                ${isCurrent && order.updated_at ? 
                    `<div class="status-time">${order.updated_at}</div>` : ''}
            </div>
        `;
    }
    
    document.getElementById('timeline-container').innerHTML = timelineHtml;
    
    document.getElementById('detail-order-no').textContent = order.order_no;
    document.getElementById('detail-status').textContent = status.text;
    document.getElementById('detail-status').className = `order-status ${status.class}`;
    document.getElementById('detail-package').textContent = order.package_name;
    document.getElementById('detail-quantity').textContent = order.quantity + ' 份';
    document.getElementById('detail-name').textContent = order.resident_name;
    document.getElementById('detail-address').textContent = `${order.building}栋 ${order.room}室`;
    document.getElementById('detail-phone').textContent = order.phone;
    document.getElementById('detail-payment').textContent = payment.text;
    document.getElementById('detail-payment').className = `payment-status ${payment.class}`;
    document.getElementById('detail-price').textContent = '¥' + order.total_price.toFixed(2);
    document.getElementById('detail-create-time').textContent = order.created_at;
    
    if (order.verification_code) {
        document.getElementById('detail-verification').textContent = order.verification_code;
        document.getElementById('detail-verification-section').style.display = 'block';
    } else {
        document.getElementById('detail-verification-section').style.display = 'none';
    }
    
    if (order.remarks) {
        document.getElementById('detail-remarks').textContent = order.remarks;
        document.getElementById('detail-remarks-section').style.display = 'block';
    } else {
        document.getElementById('detail-remarks-section').style.display = 'none';
    }
    
    document.getElementById('order-detail-modal').classList.add('active');
}

function closeOrderDetail() {
    document.getElementById('order-detail-modal').classList.remove('active');
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}
