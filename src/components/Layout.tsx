import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ShoppingBag, Store, Truck, Shield, Home, ShoppingCart, Package, Bell, MapPin, LogOut,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { isLocalAdminHost } from '../lib/adminAccess';
import type { Role } from '../lib/types';
import { useState } from 'react';
import './Layout.css';

const roleLabels: Record<Role, string> = {
  customer: 'زائر',
  vendor: 'تاجر',
  courier: 'سائق توصيل',
  admin: 'مدير المنصة',
};

export function Layout() {
  const { role, cartCount, user, notifications, markNotificationsRead, activeOrderForCustomer, activeOrderForCourier, adminUnlocked, lockAdmin } = useApp();
  const [showNotifs, setShowNotifs] = useState(false);
  const location = useLocation();
  const unread = notifications.filter((n) => !n.read).length;
  const localAdmin = isLocalAdminHost();

  const navItems = [
    { to: '/', label: 'الرئيسية', icon: Home, roles: ['customer', 'vendor', 'courier', 'admin'] as Role[] },
    { to: '/cart', label: 'السلة', icon: ShoppingCart, roles: ['customer', 'vendor', 'courier', 'admin'] as Role[], badge: cartCount },
    { to: '/orders', label: 'طلباتي', icon: Package, roles: ['customer', 'vendor', 'courier', 'admin'] as Role[], dot: !!activeOrderForCustomer },
    { to: '/vendor', label: 'لوحة المتجر', icon: Store, roles: ['vendor', 'admin'] as Role[] },
    { to: '/courier', label: 'التوصيل', icon: Truck, roles: ['courier', 'admin'] as Role[], dot: !!activeOrderForCourier },
    { to: '/admin', label: 'الإدارة', icon: Shield, roles: ['admin'] as Role[], adminOnly: true },
  ].filter((n) => n.roles.includes(role) && (!('adminOnly' in n && n.adminOnly) || (adminUnlocked && localAdmin)));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner container">
          <NavLink to="/" className="brand">
            <span className="brand-mark">
              <ShoppingBag size={20} strokeWidth={2.2} />
            </span>
            <span className="brand-name">سوق <span className="brand-accent">أونلاين</span></span>
          </NavLink>

          <nav className="desktop-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  end={item.to === '/'}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
                  {item.dot && !item.badge ? <span className="nav-dot" /> : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="topbar-actions">
            {(!adminUnlocked || !localAdmin) && (
              <div className="top-register-actions">
                <NavLink to="/welcome?register=store" className="top-register-btn" title="تسجيل متجر جديد">
                  <Store size={15} /> <span>تسجيل متجر</span>
                </NavLink>
                <NavLink to="/welcome?register=courier" className="top-register-btn top-register-gold" title="تسجيل سائق توصيل">
                  <Truck size={15} /> <span>تسجيل سائق</span>
                </NavLink>
              </div>
            )}
            <div className="location-pill" title={user.location.address}>
              <MapPin size={14} />
              <span className="location-pill-text">{user.location.address}</span>
            </div>

            <div className="notif-wrap">
              <button
                className="icon-btn"
                aria-label="الإشعارات"
                onClick={() => { setShowNotifs((v) => !v); if (!showNotifs) markNotificationsRead(); }}
              >
                <Bell size={20} />
                {unread > 0 && <span className="notif-count">{unread}</span>}
              </button>
              {showNotifs && (
                <div className="notif-panel card">
                  <div className="notif-panel-head">
                    <span>الإشعارات</span>
                    <button className="soft" onClick={() => setShowNotifs(false)} style={{fontSize:12}}>إغلاق</button>
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 && <div className="notif-empty">لا توجد إشعارات</div>}
                    {notifications.slice(0, 8).map((n) => (
                      <div key={n.id} className={`notif-item ${!n.read ? 'unread' : ''}`}>
                        <p>{n.message}</p>
                        <span className="notif-time">{new Date(n.at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="role-switch-wrap">
              <div className="role-switch" style={{cursor:'default'}}>
                <span className="role-switch-icon"><ShoppingBag size={16} /></span>
                <span className="role-switch-label">{roleLabels[role]}</span>
              </div>
            </div>
            {adminUnlocked && localAdmin && (
              <button className="icon-btn" title="قفل الإدارة" aria-label="قفل الإدارة" onClick={lockAdmin}>
                <LogOut size={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        <Outlet />
      </main>

      <nav className="mobile-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
          return (
            <NavLink key={item.to} to={item.to} className={`mobile-nav-item ${active ? 'active' : ''}`} end={item.to === '/'}>
              <span className="mobile-nav-icon">
                <Icon size={22} />
                {item.badge ? <span className="mobile-nav-badge">{item.badge}</span> : null}
                {item.dot && !item.badge ? <span className="mobile-nav-dot" /> : null}
              </span>
              <span className="mobile-nav-label">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
