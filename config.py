import os

basedir = os.path.abspath(os.path.dirname(__file__))

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'community-supply-secret-key-2024'
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL') or \
        'sqlite:///' + os.path.join(basedir, 'instance', 'community.db')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    ORDER_STATUS = {
        'PENDING': '待确认',
        'PURCHASING': '采购中',
        'DELIVERING': '分发中',
        'DELIVERED': '已送达',
        'COMPLETED': '已领取'
    }
    
    PAYMENT_STATUS = {
        'UNPAID': '未付',
        'PAID': '已付'
    }
