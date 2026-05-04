from datetime import datetime, date
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Building(db.Model):
    __tablename__ = 'buildings'
    
    id = db.Column(db.Integer, primary_key=True)
    building_no = db.Column(db.String(10), unique=True, nullable=False)
    building_name = db.Column(db.String(50), nullable=True)
    total_rooms = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'building_no': self.building_no,
            'building_name': self.building_name or f'{self.building_no}栋',
            'total_rooms': self.total_rooms,
            'is_active': self.is_active
        }

class BuildingLeader(db.Model):
    __tablename__ = 'building_leaders'
    
    id = db.Column(db.Integer, primary_key=True)
    building_id = db.Column(db.Integer, db.ForeignKey('buildings.id'), nullable=False)
    name = db.Column(db.String(50), nullable=False)
    phone = db.Column(db.String(20), unique=True, nullable=False)
    password = db.Column(db.String(100), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    building = db.relationship('Building', backref='leaders')
    
    def to_dict(self):
        return {
            'id': self.id,
            'building_id': self.building_id,
            'building_no': self.building.building_no if self.building else '',
            'name': self.name,
            'phone': self.phone,
            'is_active': self.is_active
        }

class Package(db.Model):
    __tablename__ = 'packages'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text, nullable=False)
    price = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(50), nullable=False)
    image_url = db.Column(db.String(255), nullable=True)
    stock_quantity = db.Column(db.Integer, default=999)
    max_stock = db.Column(db.Integer, default=999)
    warning_stock = db.Column(db.Integer, default=10)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'price': self.price,
            'category': self.category,
            'image_url': self.image_url,
            'stock_quantity': self.stock_quantity,
            'max_stock': self.max_stock,
            'warning_stock': self.warning_stock,
            'is_active': self.is_active,
            'is_low_stock': self.stock_quantity <= self.warning_stock,
            'is_out_of_stock': self.stock_quantity <= 0
        }

class Order(db.Model):
    __tablename__ = 'orders'
    
    id = db.Column(db.Integer, primary_key=True)
    order_no = db.Column(db.String(20), unique=True, nullable=False)
    resident_name = db.Column(db.String(50), nullable=False)
    building = db.Column(db.String(10), nullable=False)
    room = db.Column(db.String(10), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    package_id = db.Column(db.Integer, db.ForeignKey('packages.id'), nullable=False)
    quantity = db.Column(db.Integer, default=1)
    total_price = db.Column(db.Float, nullable=False)
    order_status = db.Column(db.String(20), default='PENDING')
    payment_status = db.Column(db.String(20), default='UNPAID')
    verification_code = db.Column(db.String(6), unique=True, nullable=True)
    remarks = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    package = db.relationship('Package', backref='orders')
    
    def to_dict(self):
        return {
            'id': self.id,
            'order_no': self.order_no,
            'resident_name': self.resident_name,
            'building': self.building,
            'room': self.room,
            'phone': self.phone,
            'package_id': self.package_id,
            'package_name': self.package.name if self.package else '',
            'quantity': self.quantity,
            'total_price': self.total_price,
            'order_status': self.order_status,
            'payment_status': self.payment_status,
            'verification_code': self.verification_code,
            'remarks': self.remarks,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else None,
            'updated_at': self.updated_at.strftime('%Y-%m-%d %H:%M:%S') if self.updated_at else None
        }

class DailyConsumption(db.Model):
    __tablename__ = 'daily_consumptions'
    
    id = db.Column(db.Integer, primary_key=True)
    consumption_date = db.Column(db.Date, nullable=False, index=True)
    building = db.Column(db.String(10), nullable=False, index=True)
    package_id = db.Column(db.Integer, db.ForeignKey('packages.id'), nullable=False)
    quantity = db.Column(db.Integer, default=0)
    total_amount = db.Column(db.Float, default=0.0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    package = db.relationship('Package', backref='consumptions')
    
    __table_args__ = (
        db.UniqueConstraint('consumption_date', 'building', 'package_id', name='_consumption_uc'),
    )
    
    def to_dict(self):
        return {
            'id': self.id,
            'consumption_date': self.consumption_date.strftime('%Y-%m-%d') if self.consumption_date else None,
            'building': self.building,
            'package_id': self.package_id,
            'package_name': self.package.name if self.package else '',
            'quantity': self.quantity,
            'total_amount': self.total_amount
        }

class RestockSuggestion(db.Model):
    __tablename__ = 'restock_suggestions'
    
    id = db.Column(db.Integer, primary_key=True)
    suggestion_date = db.Column(db.Date, nullable=False)
    package_id = db.Column(db.Integer, db.ForeignKey('packages.id'), nullable=False)
    current_stock = db.Column(db.Integer, default=0)
    warning_stock = db.Column(db.Integer, default=10)
    max_stock = db.Column(db.Integer, default=999)
    suggested_quantity = db.Column(db.Integer, default=0)
    avg_daily_consumption = db.Column(db.Float, default=0.0)
    is_handled = db.Column(db.Boolean, default=False)
    handled_at = db.Column(db.DateTime, nullable=True)
    handled_by = db.Column(db.String(50), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    package = db.relationship('Package', backref='suggestions')
    
    def to_dict(self):
        return {
            'id': self.id,
            'suggestion_date': self.suggestion_date.strftime('%Y-%m-%d') if self.suggestion_date else None,
            'package_id': self.package_id,
            'package_name': self.package.name if self.package else '',
            'current_stock': self.current_stock,
            'warning_stock': self.warning_stock,
            'max_stock': self.max_stock,
            'suggested_quantity': self.suggested_quantity,
            'avg_daily_consumption': self.avg_daily_consumption,
            'is_handled': self.is_handled,
            'handled_at': self.handled_at.strftime('%Y-%m-%d %H:%M:%S') if self.handled_at else None
        }
