import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ShoppingBag, Store, Truck, Shield, Home, ShoppingCart, Package, Bell, MapPin, ChevronDown,
} from 'lucide-react';
import { useApp } from '../lib/store';
import type { Role } from '../lib/types';
import { useState } from 'react';
import './Layout.css';

const roleLabels: Record<Role, string> = {
  customer: 'مشتري',
  vendor: 'تاجر',
  courier: 'سائق توصيل',
  admin: 'مدير المنصة',
};

const roleIcons: Record<Role, typeof Home> = {
  customer: ShoppingBag,
  vendor: Store,
  courier: Truck,
  admin: Shield,
};

export function Layout() {
  const { role, setRole, cartCount, user, notifications, markNotificationsRead, activeOrderForCustomer, activeOrderForCourier } = useApp();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const location = useLocation();
  const unread = notifications.filter((n) => !n.read).length;

  const navItems = [
    { to: '/', label: 'الرئيسية', icon: Home, roles: ['customer', 'vendor', 'courier', 'admin'] as Role[] },
    { to: '/cart', label: 'السلة', icon: ShoppingCart, roles: ['customer'] as Role[], badge: cartCount },
    { to: '/orders', label: 'طلباتي', icon: Package, roles: ['customer'] as Role[], dot: !!activeOrderForCustomer },
    { to: '/vendor', label: 'لوحة المتجر', icon: Store, roles: ['vendor'] as Role[] },
    { to: '/courier', label: 'التوصيل', icon: Truck, roles: ['courier'] as Role[], dot: !!activeOrderForCourier },
    { to: '/admin', label: 'الإدارة', icon: Shield, roles: ['admin'] as Role[] },
  ].filter((n) => n.roles.includes(role));

  const RoleIcon = roleIcons[role];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner container">
          <NavLink to="/" className="brand" onClick={() => setShowRoleMenu(false)}>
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
            <div className="location-pill" title={user.location.address}>
              <MapPin size={14} />
              <span className="location-pill-text">{user.location.address}</span>
            </div>

            <div className="notif-wrap">
              <button
                className="icon-btn"
                aria-label="الإشعارات"
                onClick={() => { setShowNotifs((v) => !v); if (!showNotifs) markNotificationsRead(); setShowRoleMenu(false); }}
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
              <button className="role-switch" onClick={() => { setShowRoleMenu((v) => !v); setShowNotifs(false); }}>
                <span className="role-switch-icon"><RoleIcon size={16} /></span>
                <span className="role-switch-label">{roleLabels[role]}</span>
                <ChevronDown size={14} className="soft" />
              </button>
              {showRoleMenu && (
                <div className="role-menu card">
                  <div className="role-menu-head">عرض التطبيق كـ</div>
                  {(Object.keys(roleLabels) as Role[]).map((r) => {
                    const Icon = roleIcons[r];
                    return (
                      <button
                        key={r}
                        className={`role-menu-item ${role === r ? 'active' : ''}`}
                        onClick={() => {
                          setRole(r);
                          setShowRoleMenu(false);
                        }}
                      >
                        <Icon size={16} />
                        <span>{roleLabels[r]}</span>
                        {role === r && <span className="role-menu-check">✓</span>}
                      </button>
                    );
                  })}
                  <div className="role-menu-note">للعرض التجريبي: بدّل الدور لاستكشاف تجربة كل مستخدم.</div>
                </div>
              )}
            </div>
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
