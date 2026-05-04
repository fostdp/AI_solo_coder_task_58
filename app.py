import os
import random
import string
import io
import csv
from datetime import datetime, date, timedelta
from flask import Flask, render_template, jsonify, request, make_response
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from config import Config
from models import db, Package, Order, Building, BuildingLeader, DailyConsumption, RestockSuggestion

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    
    CORS(app)
    db.init_app(app)
    
    with app.app_context():
        instance_path = os.path.join(os.path.abspath(os.path.dirname(__file__)), 'instance')
        if not os.path.exists(instance_path):
            os.makedirs(instance_path)
        db.create_all()
        init_default_data()
    
    return app

def generate_order_no():
    date_str = datetime.now().strftime('%Y%m%d%H%M%S')
    random_str = ''.join(random.choices(string.digits, k=4))
    return f'ORD{date_str}{random_str}'

def generate_verification_code():
    return ''.join(random.choices(string.digits, k=6))

def init_default_data():
    if Building.query.count() == 0:
        default_buildings = [
            {'building_no': '1', 'building_name': '1栋', 'total_rooms': 30},
            {'building_no': '2', 'building_name': '2栋', 'total_rooms': 30},
            {'building_no': '3', 'building_name': '3栋', 'total_rooms': 30},
            {'building_no': '4', 'building_name': '4栋', 'total_rooms': 24},
            {'building_no': '5', 'building_name': '5栋', 'total_rooms': 24},
            {'building_no': '6', 'building_name': '6栋', 'total_rooms': 18},
        ]
        
        for b in default_buildings:
            building = Building(**b)
            db.session.add(building)
        
        db.session.commit()
        print('默认楼栋数据已初始化')
    
    if BuildingLeader.query.count() == 0:
        buildings = Building.query.all()
        for i, building in enumerate(buildings):
            leader = BuildingLeader(
                building_id=building.id,
                name=f'{building.building_no}栋楼长',
                phone=f'1380000{1000 + i}',
                password=generate_password_hash('123456'),
                is_active=True
            )
            db.session.add(leader)
        
        db.session.commit()
        print('默认楼长数据已初始化')
    
    if Package.query.count() == 0:
        default_packages = [
            {
                'name': '蔬菜套餐A',
                'description': '包含：白菜2斤、萝卜1斤、土豆2斤、洋葱1斤、西红柿1斤',
                'price': 58.0,
                'category': '蔬菜',
                'stock_quantity': 50,
                'max_stock': 100,
                'warning_stock': 10,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=fresh%20vegetable%20package%20with%20cabbage%20radish%20potato%20onion%20tomato%20in%20plastic%20bag%20clean%20white%20background&image_size=square'
            },
            {
                'name': '蔬菜套餐B',
                'description': '包含：青菜2斤、黄瓜2斤、茄子1斤、辣椒1斤、豆角1斤',
                'price': 68.0,
                'category': '蔬菜',
                'stock_quantity': 50,
                'max_stock': 100,
                'warning_stock': 10,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=fresh%20green%20vegetables%20spinach%20cucumber%20eggplant%20peppers%20beans%20in%20basket%20clean%20white%20background&image_size=square'
            },
            {
                'name': '肉类套餐',
                'description': '包含：猪肉2斤、鸡肉1斤、鸡蛋10个',
                'price': 128.0,
                'category': '肉类',
                'stock_quantity': 30,
                'max_stock': 60,
                'warning_stock': 5,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=fresh%20raw%20pork%20chicken%20and%20eggs%20in%20package%20clean%20white%20background%20food%20photography&image_size=square'
            },
            {
                'name': '日用品套餐',
                'description': '包含：牙膏1支、牙刷2支、香皂2块、卫生纸1提',
                'price': 45.0,
                'category': '日用品',
                'stock_quantity': 80,
                'max_stock': 150,
                'warning_stock': 20,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=daily%20necessities%20toothpaste%20toothbrush%20soap%20toilet%20paper%20in%20package%20clean%20white%20background&image_size=square'
            },
            {
                'name': '常用药品套餐',
                'description': '包含：感冒药、退烧药、消炎药、体温计（请凭医嘱使用）',
                'price': 88.0,
                'category': '药品',
                'stock_quantity': 20,
                'max_stock': 50,
                'warning_stock': 5,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=medical%20medicine%20package%20pills%20capsules%20thermometer%20in%20white%20box%20clean%20background&image_size=square'
            },
            {
                'name': '综合大礼包',
                'description': '包含：蔬菜套餐A + 肉类套餐 + 日用品套餐',
                'price': 218.0,
                'category': '综合',
                'stock_quantity': 25,
                'max_stock': 50,
                'warning_stock': 8,
                'image_url': 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=big%20food%20supply%20package%20vegetables%20meat%20daily%20necessities%20bundled%20together%20clean%20white%20background&image_size=square'
            }
        ]
        
        for pkg in default_packages:
            package = Package(**pkg)
            db.session.add(package)
        
        db.session.commit()
        print('默认套餐数据已初始化')

app = create_app()

@app.route('/')
def index():
    return render_template('resident/index.html')

@app.route('/admin')
def admin():
    return render_template('admin/index.html')

@app.route('/leader')
def leader():
    return render_template('leader/index.html')

@app.route('/api/buildings', methods=['GET'])
def get_buildings():
    buildings = Building.query.filter_by(is_active=True).all()
    return jsonify({
        'success': True,
        'data': [b.to_dict() for b in buildings]
    })

@app.route('/api/buildings', methods=['POST'])
def create_building():
    data = request.get_json()
    building = Building(
        building_no=data.get('building_no'),
        building_name=data.get('building_name'),
        total_rooms=data.get('total_rooms', 0)
    )
    db.session.add(building)
    db.session.commit()
    return jsonify({
        'success': True,
        'data': building.to_dict()
    }), 201

@app.route('/api/leaders/login', methods=['POST'])
def leader_login():
    data = request.get_json()
    phone = data.get('phone')
    password = data.get('password')
    
    if not phone or not password:
        return jsonify({
            'success': False,
            'message': '请输入手机号和密码'
        }), 400
    
    leader = BuildingLeader.query.filter_by(phone=phone, is_active=True).first()
    
    if not leader or not check_password_hash(leader.password, password):
        return jsonify({
            'success': False,
            'message': '手机号或密码错误'
        }), 401
    
    return jsonify({
        'success': True,
        'data': leader.to_dict(),
        'message': '登录成功'
    })

@app.route('/api/leaders/<int:leader_id>/orders', methods=['GET'])
def get_leader_orders(leader_id):
    leader = BuildingLeader.query.get_or_404(leader_id)
    building = leader.building
    
    if not building:
        return jsonify({
            'success': False,
            'message': '楼栋信息不存在'
        }), 400
    
    status = request.args.get('status')
    query = Order.query.filter_by(building=building.building_no)
    
    if status:
        query = query.filter_by(order_status=status)
    
    orders = query.order_by(Order.created_at.desc()).all()
    
    return jsonify({
        'success': True,
        'data': {
            'building': building.to_dict(),
            'orders': [order.to_dict() for order in orders]
        }
    })

@app.route('/api/leaders/<int:leader_id>/summary', methods=['GET'])
def get_leader_summary(leader_id):
    from sqlalchemy import func
    
    leader = BuildingLeader.query.get_or_404(leader_id)
    building = leader.building
    
    if not building:
        return jsonify({
            'success': False,
            'message': '楼栋信息不存在'
        }), 400
    
    summary = db.session.query(
        Package.name,
        Package.price,
        func.count(Order.id).label('order_count'),
        func.sum(Order.quantity).label('total_quantity'),
        func.sum(Order.total_price).label('total_amount')
    ).select_from(Package).outerjoin(
        Order,
        db.and_(
            Order.package_id == Package.id,
            Order.building == building.building_no,
            Order.order_status != 'COMPLETED'
        )
    ).filter(
        Package.is_active == True
    ).group_by(Package.id, Package.name, Package.price).all()
    
    result = []
    total_orders = 0
    total_amount = 0
    
    for row in summary:
        order_count = row.order_count or 0
        total_quantity = row.total_quantity or 0
        total_amount_row = row.total_amount or 0
        
        result.append({
            'package_name': row.name,
            'price': row.price,
            'order_count': order_count,
            'total_quantity': total_quantity,
            'total_amount': total_amount_row
        })
        total_orders += order_count
        total_amount += total_amount_row
    
    return jsonify({
        'success': True,
        'data': {
            'building': building.to_dict(),
            'items': result,
            'total_orders': total_orders,
            'total_amount': total_amount
        }
    })

@app.route('/api/packages', methods=['GET'])
def get_packages():
    packages = Package.query.filter_by(is_active=True).all()
    return jsonify({
        'success': True,
        'data': [pkg.to_dict() for pkg in packages]
    })

@app.route('/api/packages/all', methods=['GET'])
def get_all_packages():
    packages = Package.query.all()
    return jsonify({
        'success': True,
        'data': [pkg.to_dict() for pkg in packages]
    })

@app.route('/api/packages/<int:package_id>', methods=['GET'])
def get_package(package_id):
    package = Package.query.get_or_404(package_id)
    return jsonify({
        'success': True,
        'data': package.to_dict()
    })

@app.route('/api/packages', methods=['POST'])
def create_package():
    data = request.get_json()
    package = Package(
        name=data.get('name'),
        description=data.get('description'),
        price=data.get('price'),
        category=data.get('category'),
        image_url=data.get('image_url'),
        stock_quantity=data.get('stock_quantity', 999),
        max_stock=data.get('max_stock', 999),
        warning_stock=data.get('warning_stock', 10),
        is_active=data.get('is_active', True)
    )
    db.session.add(package)
    db.session.commit()
    return jsonify({
        'success': True,
        'data': package.to_dict()
    }), 201

@app.route('/api/packages/<int:package_id>', methods=['PUT'])
def update_package(package_id):
    package = Package.query.get_or_404(package_id)
    data = request.get_json()
    
    package.name = data.get('name', package.name)
    package.description = data.get('description', package.description)
    package.price = data.get('price', package.price)
    package.category = data.get('category', package.category)
    package.image_url = data.get('image_url', package.image_url)
    package.stock_quantity = data.get('stock_quantity', package.stock_quantity)
    package.max_stock = data.get('max_stock', package.max_stock)
    package.warning_stock = data.get('warning_stock', package.warning_stock)
    package.is_active = data.get('is_active', package.is_active)
    
    db.session.commit()
    return jsonify({
        'success': True,
        'data': package.to_dict()
    })

@app.route('/api/packages/<int:package_id>/stock', methods=['PUT'])
def update_package_stock(package_id):
    package = Package.query.get_or_404(package_id)
    data = request.get_json()
    
    change_type = data.get('type')
    quantity = data.get('quantity', 0)
    
    if change_type == 'add':
        package.stock_quantity += quantity
        if package.stock_quantity > package.max_stock:
            package.stock_quantity = package.max_stock
    elif change_type == 'subtract':
        package.stock_quantity -= quantity
        if package.stock_quantity < 0:
            package.stock_quantity = 0
    elif change_type == 'set':
        package.stock_quantity = min(quantity, package.max_stock)
    
    db.session.commit()
    return jsonify({
        'success': True,
        'data': package.to_dict()
    })

@app.route('/api/packages/<int:package_id>', methods=['DELETE'])
def delete_package(package_id):
    package = Package.query.get_or_404(package_id)
    package.is_active = False
    db.session.commit()
    return jsonify({
        'success': True,
        'message': '套餐已下架'
    })

@app.route('/api/orders', methods=['GET'])
def get_orders():
    building = request.args.get('building')
    room = request.args.get('room')
    phone = request.args.get('phone')
    status = request.args.get('status')
    
    query = Order.query
    
    if building:
        query = query.filter_by(building=building)
    if room:
        query = query.filter_by(room=room)
    if phone:
        query = query.filter_by(phone=phone)
    if status:
        query = query.filter_by(order_status=status)
    
    orders = query.order_by(Order.created_at.desc()).all()
    return jsonify({
        'success': True,
        'data': [order.to_dict() for order in orders]
    })

@app.route('/api/orders/<int:order_id>', methods=['GET'])
def get_order(order_id):
    order = Order.query.get_or_404(order_id)
    return jsonify({
        'success': True,
        'data': order.to_dict()
    })

@app.route('/api/orders', methods=['POST'])
def create_order():
    data = request.get_json()
    
    package = Package.query.get(data.get('package_id'))
    if not package:
        return jsonify({
            'success': False,
            'message': '套餐不存在'
        }), 400
    
    if not package.is_active:
        return jsonify({
            'success': False,
            'message': '该套餐已下架'
        }), 400
    
    quantity = data.get('quantity', 1)
    
    if package.stock_quantity < quantity:
        return jsonify({
            'success': False,
            'message': f'库存不足，当前库存：{package.stock_quantity} 份'
        }), 400
    
    total_price = package.price * quantity
    
    order = Order(
        order_no=generate_order_no(),
        resident_name=data.get('resident_name'),
        building=data.get('building'),
        room=data.get('room'),
        phone=data.get('phone'),
        package_id=package.id,
        quantity=quantity,
        total_price=total_price,
        remarks=data.get('remarks')
    )
    
    package.stock_quantity -= quantity
    
    db.session.add(order)
    db.session.commit()
    
    return jsonify({
        'success': True,
        'data': order.to_dict()
    }), 201

@app.route('/api/orders/<int:order_id>/status', methods=['PUT'])
def update_order_status(order_id):
    order = Order.query.get_or_404(order_id)
    data = request.get_json()
    
    new_status = data.get('status')
    valid_statuses = ['PENDING', 'PURCHASING', 'DELIVERING', 'DELIVERED', 'COMPLETED']
    
    if new_status not in valid_statuses:
        return jsonify({
            'success': False,
            'message': '无效的订单状态'
        }), 400
    
    old_status = order.order_status
    order.order_status = new_status
    
    if new_status == 'COMPLETED':
        order.verification_code = None
        _record_consumption(order)
    
    db.session.commit()
    return jsonify({
        'success': True,
        'data': order.to_dict()
    })

def _record_consumption(order):
    today = date.today()
    consumption = DailyConsumption.query.filter_by(
        consumption_date=today,
        building=order.building,
        package_id=order.package_id
    ).first()
    
    if consumption:
        consumption.quantity += order.quantity
        consumption.total_amount += order.total_price
    else:
        consumption = DailyConsumption(
            consumption_date=today,
            building=order.building,
            package_id=order.package_id,
            quantity=order.quantity,
            total_amount=order.total_price
        )
        db.session.add(consumption)

@app.route('/api/orders/<int:order_id>/payment', methods=['PUT'])
def update_payment_status(order_id):
    order = Order.query.get_or_404(order_id)
    data = request.get_json()
    
    new_status = data.get('status')
    valid_statuses = ['UNPAID', 'PAID']
    
    if new_status not in valid_statuses:
        return jsonify({
            'success': False,
            'message': '无效的支付状态'
        }), 400
    
    order.payment_status = new_status
    db.session.commit()
    return jsonify({
        'success': True,
        'data': order.to_dict()
    })

@app.route('/api/orders/<int:order_id>/verify', methods=['POST'])
def verify_order(order_id):
    order = Order.query.get_or_404(order_id)
    
    if order.order_status == 'COMPLETED':
        return jsonify({
            'success': False,
            'message': '该订单已完成领取'
        }), 400
    
    if not order.verification_code:
        order.verification_code = generate_verification_code()
        db.session.commit()
    
    return jsonify({
        'success': True,
        'data': {
            'order_id': order.id,
            'order_no': order.order_no,
            'verification_code': order.verification_code
        }
    })

@app.route('/api/orders/verify-by-code', methods=['POST'])
def verify_by_code():
    data = request.get_json()
    code = data.get('code')
    
    if not code:
        return jsonify({
            'success': False,
            'message': '请提供核销码'
        }), 400
    
    try:
        order = Order.query.filter_by(verification_code=code).with_for_update().first()
        
        if not order:
            return jsonify({
                'success': False,
                'message': '核销码无效或已被使用'
            }), 404
        
        if order.order_status == 'COMPLETED':
            return jsonify({
                'success': False,
                'message': '该订单已领取，请勿重复核销'
            }), 400
        
        if not order.verification_code:
            return jsonify({
                'success': False,
                'message': '该订单暂无有效核销码'
            }), 400
        
        order.order_status = 'COMPLETED'
        order.verification_code = None
        
        _record_consumption(order)
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'data': order.to_dict(),
            'message': '核销成功，已完成领取'
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': '核销失败，请稍后重试'
        }), 500

@app.route('/api/orders/summary', methods=['GET'])
def get_order_summary():
    from sqlalchemy import func, func as func_
    
    summary = db.session.query(
        Package.id,
        Package.name,
        Package.price,
        Package.stock_quantity,
        Package.warning_stock,
        func.count(Order.id).label('order_count'),
        func.coalesce(func.sum(Order.quantity), 0).label('total_quantity'),
        func.coalesce(func.sum(Order.total_price), 0).label('total_amount')
    ).select_from(Package).outerjoin(
        Order,
        db.and_(
            Order.package_id == Package.id,
            Order.order_status != 'COMPLETED'
        )
    ).filter(
        Package.is_active == True
    ).group_by(Package.id, Package.name, Package.price, 
                 Package.stock_quantity, Package.warning_stock).all()
    
    result = []
    total_orders = 0
    total_amount = 0
    
    for row in summary:
        order_count = row.order_count or 0
        total_quantity = row.total_quantity or 0
        total_amount_row = row.total_amount or 0
        
        result.append({
            'package_name': row.name,
            'price': row.price,
            'stock_quantity': row.stock_quantity,
            'warning_stock': row.warning_stock,
            'is_low_stock': row.stock_quantity <= row.warning_stock,
            'order_count': order_count,
            'total_quantity': total_quantity,
            'total_amount': total_amount_row
        })
        total_orders += order_count
        total_amount += total_amount_row
    
    return jsonify({
        'success': True,
        'data': {
            'items': result,
            'total_orders': total_orders,
            'total_amount': total_amount
        }
    })

@app.route('/api/orders/batch-status', methods=['PUT'])
def batch_update_status():
    data = request.get_json()
    order_ids = data.get('order_ids', [])
    new_status = data.get('status')
    
    valid_statuses = ['PENDING', 'PURCHASING', 'DELIVERING', 'DELIVERED', 'COMPLETED']
    
    if new_status not in valid_statuses:
        return jsonify({
            'success': False,
            'message': '无效的订单状态'
        }), 400
    
    if not order_ids:
        return jsonify({
            'success': False,
            'message': '请选择要更新的订单'
        }), 400
    
    if new_status == 'COMPLETED':
        orders = Order.query.filter(Order.id.in_(order_ids)).all()
        for order in orders:
            if order.order_status != 'COMPLETED':
                order.order_status = 'COMPLETED'
                order.verification_code = None
                _record_consumption(order)
    else:
        Order.query.filter(Order.id.in_(order_ids)).update(
            {Order.order_status: new_status},
            synchronize_session=False
        )
    
    db.session.commit()
    
    return jsonify({
        'success': True,
        'message': f'已更新 {len(order_ids)} 个订单状态'
    })

@app.route('/api/statistics/consumption', methods=['GET'])
def get_consumption_statistics():
    from sqlalchemy import func
    
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    building = request.args.get('building')
    
    query = db.session.query(
        DailyConsumption.consumption_date,
        DailyConsumption.building,
        Package.name.label('package_name'),
        func.sum(DailyConsumption.quantity).label('total_quantity'),
        func.sum(DailyConsumption.total_amount).label('total_amount')
    ).join(Package)
    
    if start_date:
        try:
            start = datetime.strptime(start_date, '%Y-%m-%d').date()
            query = query.filter(DailyConsumption.consumption_date >= start)
        except:
            pass
    
    if end_date:
        try:
            end = datetime.strptime(end_date, '%Y-%m-%d').date()
            query = query.filter(DailyConsumption.consumption_date <= end)
        except:
            pass
    
    if building:
        query = query.filter(DailyConsumption.building == building)
    
    query = query.group_by(
        DailyConsumption.consumption_date,
        DailyConsumption.building,
        Package.id,
        Package.name
    ).order_by(DailyConsumption.consumption_date.desc())
    
    consumptions = query.all()
    
    result = []
    for row in consumptions:
        result.append({
            'date': row.consumption_date.strftime('%Y-%m-%d') if row.consumption_date else None,
            'building': row.building,
            'package_name': row.package_name,
            'quantity': row.total_quantity,
            'amount': row.total_amount
        })
    
    return jsonify({
        'success': True,
        'data': result
    })

@app.route('/api/statistics/export', methods=['GET'])
def export_statistics():
    from sqlalchemy import func
    
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    building = request.args.get('building')
    
    query = db.session.query(
        DailyConsumption.consumption_date,
        DailyConsumption.building,
        Package.name.label('package_name'),
        func.sum(DailyConsumption.quantity).label('total_quantity'),
        func.sum(DailyConsumption.total_amount).label('total_amount')
    ).join(Package)
    
    if start_date:
        try:
            start = datetime.strptime(start_date, '%Y-%m-%d').date()
            query = query.filter(DailyConsumption.consumption_date >= start)
        except:
            pass
    
    if end_date:
        try:
            end = datetime.strptime(end_date, '%Y-%m-%d').date()
            query = query.filter(DailyConsumption.consumption_date <= end)
        except:
            pass
    
    if building:
        query = query.filter(DailyConsumption.building == building)
    
    query = query.group_by(
        DailyConsumption.consumption_date,
        DailyConsumption.building,
        Package.id,
        Package.name
    ).order_by(DailyConsumption.consumption_date.desc())
    
    consumptions = query.all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    writer.writerow(['日期', '楼栋', '套餐名称', '数量', '金额(元)'])
    
    total_quantity = 0
    total_amount = 0
    
    for row in consumptions:
        writer.writerow([
            row.consumption_date.strftime('%Y-%m-%d') if row.consumption_date else '',
            f'{row.building}栋',
            row.package_name,
            row.total_quantity,
            f'{row.total_amount:.2f}'
        ])
        total_quantity += row.total_quantity
        total_amount += row.total_amount
    
    writer.writerow([])
    writer.writerow(['合计', '', '', total_quantity, f'{total_amount:.2f}'])
    
    output.seek(0)
    
    response = make_response(output.getvalue())
    response.headers["Content-Disposition"] = f"attachment; filename=consumption_{date.today()}.csv"
    response.headers["Content-type"] = "text/csv"
    
    return response

@app.route('/api/restock/suggestions', methods=['GET'])
def get_restock_suggestions():
    from sqlalchemy import func, case
    
    seven_days_ago = date.today() - timedelta(days=7)
    
    avg_consumption = db.session.query(
        DailyConsumption.package_id,
        func.avg(DailyConsumption.quantity).label('avg_daily')
    ).filter(
        DailyConsumption.consumption_date >= seven_days_ago
    ).group_by(DailyConsumption.package_id).subquery()
    
    suggestions = db.session.query(
        Package.id,
        Package.name,
        Package.stock_quantity,
        Package.max_stock,
        Package.warning_stock,
        func.coalesce(avg_consumption.c.avg_daily, 0).label('avg_daily')
    ).select_from(Package).outerjoin(
        avg_consumption,
        avg_consumption.c.package_id == Package.id
    ).filter(
        Package.is_active == True
    ).all()
    
    result = []
    for row in suggestions:
        avg_daily = float(row.avg_daily or 0)
        suggested_quantity = 0
        is_need_restock = False
        
        if row.stock_quantity <= row.warning_stock:
            suggested_quantity = row.max_stock - row.stock_quantity
            if avg_daily > 0:
                suggested_quantity = max(suggested_quantity, int(avg_daily * 7))
            is_need_restock = True
        
        result.append({
            'package_id': row.id,
            'package_name': row.name,
            'current_stock': row.stock_quantity,
            'warning_stock': row.warning_stock,
            'max_stock': row.max_stock,
            'avg_daily_consumption': round(avg_daily, 2),
            'suggested_quantity': suggested_quantity,
            'is_low_stock': row.stock_quantity <= row.warning_stock,
            'is_need_restock': is_need_restock
        })
    
    result.sort(key=lambda x: (0 if x['is_need_restock'] else 1, x['current_stock']))
    
    return jsonify({
        'success': True,
        'data': result
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)

