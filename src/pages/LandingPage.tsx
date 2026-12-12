import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Truck, ShoppingBag, Shield, ArrowLeft, BadgeCheck } from 'lucide-react';
import { useApp } from '../lib/store';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { toast } from '../components/Toast';
import type { CategoryId } from '../lib/types';
import './LandingPage.css';

export function LandingPage() {
  const { enterAsGuest, registerStore, registerCourierLocal, categories, unlockAdmin } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState<'choose' | 'store' | 'courier' | 'admin'>('choose');
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [storeForm, setStoreForm] = useState({
    storeName: '', ownerName: '', phone: '', address: '', categoryId: 'restaurant' as CategoryId, password: '',
  });
  const [courierForm, setCourierForm] = useState({
    name: '', phone: '', vehicle: 'دراجة', idNumber: '', password: '',
  });

  const goGuest = () => { enterAsGuest(); nav('/', { replace: true }); };

  const submitStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeForm.storeName || !storeForm.ownerName || !storeForm.phone) { toast('أكمل بيانات المتجر', 'error'); return; }
    setBusy(true);
    try {
      // Always register locally so the demo works; also sync to Supabase when configured.
      registerStore({
        storeName: storeForm.storeName,
        ownerName: storeForm.ownerName,
        phone: storeForm.phone,
        address: storeForm.address || 'الرياض',
        categoryId: storeForm.categoryId,
        plan: 'monthly',
      });
      if (supabaseConfigured && supabase) {
        // best-effort auth + insert; failure does not block demo
        const email = `${storeForm.phone.replace(/\D/g,'') || Date.now()}@souq-online.local`;
        const { data: auth } = await supabase.auth.signUp({ email, password: storeForm.password || 'Souq@12345', options: { data: { role: 'vendor', name: storeForm.ownerName, phone: storeForm.phone } } });
        const ownerId = auth.user?.id;
        await supabase.from('stores').insert({
          owner_id: ownerId || null,
          name: storeForm.storeName,
          category: storeForm.categoryId,
          description: 'متجر جديد بانتظار موافقة الإدارة.',
          address: storeForm.address || 'الرياض',
          status: 'pending_review',
          plan: 'monthly',
          monthly_fee: 199,
          commission_rate: 5,
        });
      }
      toast('تم إرسال طلب تسجيل المتجر. بانتظار موافقة الإدارة.', 'success');
      nav('/vendor', { replace: true });
    } catch {
      toast('تم حفظ الطلب محلياً (تعذر الاتصال بـ Supabase).', 'success');
      nav('/vendor', { replace: true });
    } finally { setBusy(false); }
  };

  const submitCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courierForm.name || !courierForm.phone || !courierForm.idNumber) { toast('أكمل بيانات السائق والهوية', 'error'); return; }
    setBusy(true);
    try {
      registerCourierLocal({ name: courierForm.name, phone: courierForm.phone, vehicle: courierForm.vehicle as 'دراجة'|'سيارة'|'مشياً', idNumber: courierForm.idNumber });
      if (supabaseConfigured && supabase) {
        const email = `${courierForm.phone.replace(/\D/g,'') || Date.now()}@courier.souq-online.local`;
        const { data: auth } = await supabase.auth.signUp({ email, password: courierForm.password || 'Souq@12345', options: { data: { role: 'courier', name: courierForm.name, phone: courierForm.phone } } });
        await supabase.from('couriers').insert({
          user_id: auth.user?.id || null,
          full_name: courierForm.name,
          phone: courierForm.phone,
          vehicle: courierForm.vehicle,
          id_number: courierForm.idNumber,
          kyc_status: 'submitted',
        });
      }
      toast('تم استلام طلب تسجيل السائق. بانتظار مراجعة الإدارة.', 'success');
      nav('/courier', { replace: true });
    } catch {
      toast('تم الحفظ محلياً. بانتظار مراجعة الإدارة.', 'success');
      nav('/courier', { replace: true });
    } finally { setBusy(false); }
  };

  const submitAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockAdmin(pin)) { toast('تم فتح لوحة الإدارة على هذا الجهاز', 'success'); nav('/admin', { replace: true }); }
    else toast('رمز الإدارة غير صحيح', 'error');
  };

  return (
    <div className="landing">
      <div className="landing-bg" />
      <div className="landing-shell">
        <header className="landing-header">
          <div className="landing-brand">
            <span className="brand-mark"><ShoppingBag size={20} strokeWidth={2.2} /></span>
            <span className="brand-name">سوق <span className="brand-accent">أونلاين</span></span>
          </div>
          <button className="landing-admin-link" onClick={() => setMode('admin')} aria-label="دخول الإدارة">
            <Shield size={15} /> الإدارة
          </button>
        </header>

        <main className="landing-main">
          <div className="landing-hero">
            <p className="feed-eyebrow"><BadgeCheck size={14} /> سوق المتاجر المحلية</p>
            <h1 className="landing-title">اكتشف منتجات مدينتك<br /><span className="feed-title-accent">واطلبها بسهولة.</span></h1>
            <p className="landing-sub">سوق أونلاين يجمع المتاجر والمطاعم والماركت في مكان واحد. تصفح كزبون بدون تسجيل، أو سجّل متجرك/كسائق وابدأ العمل.</p>
          </div>

          {mode === 'choose' && (
            <div className="landing-cards">
              <button className="landing-card card" onClick={() => setMode('store')}>
                <span className="landing-card-icon tone-brand"><Store size={26} /></span>
                <div className="landing-card-body">
                  <h2>تسجيل كمحل تجاري</h2>
                  <p>اعرض منتجاتك واستقبل الطلبات. اشتراك شهري لأول شهر ثم نسبة مئوية على الطلبات.</p>
                </div>
                <span className="landing-card-arrow"><ArrowLeft size={18} /></span>
              </button>

              <button className="landing-card card" onClick={() => setMode('courier')}>
                <span className="landing-card-icon tone-gold"><Truck size={26} /></span>
                <div className="landing-card-body">
                  <h2>تسجيل كسائق توصيل</h2>
                  <p>سجّل بياناتك وارفع هويتك، وبعد اعتماد الإدارة استقبل طلبات قريبة منك.</p>
                </div>
                <span className="landing-card-arrow"><ArrowLeft size={18} /></span>
              </button>

              <div className="landing-divider"><span>أو</span></div>

              <button className="btn btn-primary btn-block landing-guest-btn" onClick={goGuest}>
                <ShoppingBag size={18} /> المتابعة كزبون (بدون تسجيل)
              </button>
              <p className="landing-note">يمكنك تصفح المنتجات والطلب كضيف. إنشاء حساب اختياري لاحقاً.</p>
            </div>
          )}

          {mode === 'store' && (
            <form className="card landing-form" onSubmit={submitStore}>
              <div className="landing-form-head">
                <div>
                  <p className="vendor-kicker">تسجيل محل تجاري</p>
                  <h2 className="section-title" style={{fontSize:22}}>أنشئ متجرك على سوق أونلاين</h2>
                  <p className="section-sub">الخطة: <strong>اشتراك شهري 199 ر.س</strong> لأول فترة، ثم يتحول تلقائياً إلى <strong>نسبة 5%</strong> على الطلبات.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <div className="form-grid">
                <label className="field"><span className="field-label">اسم المتجر *</span><input className="input" value={storeForm.storeName} onChange={e=>setStoreForm({...storeForm,storeName:e.target.value})} required /></label>
                <label className="field"><span className="field-label">اسم صاحب المتجر *</span><input className="input" value={storeForm.ownerName} onChange={e=>setStoreForm({...storeForm,ownerName:e.target.value})} required /></label>
                <label className="field"><span className="field-label">رقم الجوال *</span><input className="input" value={storeForm.phone} onChange={e=>setStoreForm({...storeForm,phone:e.target.value})} required placeholder="05xxxxxxxx" /></label>
                <label className="field"><span className="field-label">الفئة</span>
                  <select className="input" value={storeForm.categoryId} onChange={e=>setStoreForm({...storeForm,categoryId:e.target.value as CategoryId})}>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="field field-full"><span className="field-label">عنوان المتجر / المدينة</span><input className="input" value={storeForm.address} onChange={e=>setStoreForm({...storeForm,address:e.target.value})} placeholder="مثال: حي النخيل، الرياض" /></label>
                <label className="field"><span className="field-label">كلمة مرور (لحساب Supabase إن وُجد)</span><input className="input" type="password" value={storeForm.password} onChange={e=>setStoreForm({...storeForm,password:e.target.value})} placeholder="اختياري في الوضع التجريبي" /></label>
              </div>
              <div className="landing-plan-note">
                <span className="plan-pill">الخطة</span>
                <span>شهري 199 ر.س للبداية → بعدها 5% عمولة على كل طلب. يتم التفعيل بعد موافقة الإدارة.</span>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'جارٍ الإرسال...' : 'إرسال طلب التسجيل'}</button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {!supabaseConfigured && <p className="field-hint">وضع تجريبي: Supabase غير مضبوط، سيتم حفظ الطلب محلياً. اضبط <code>VITE_SUPABASE_URL</code> و<code>VITE_SUPABASE_ANON_KEY</code> للربط الحقيقي.</p>}
            </form>
          )}

          {mode === 'courier' && (
            <form className="card landing-form" onSubmit={submitCourier}>
              <div className="landing-form-head">
                <div>
                  <p className="vendor-kicker">تسجيل سائق توصيل</p>
                  <h2 className="section-title" style={{fontSize:22}}>انضم كسائق توصيل</h2>
                  <p className="section-sub">أدخل بياناتك الأساسية. بعد التسجيل ستحتاج لرفع الهوية واعتماد الإدارة.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <div className="form-grid">
                <label className="field"><span className="field-label">الاسم الكامل *</span><input className="input" value={courierForm.name} onChange={e=>setCourierForm({...courierForm,name:e.target.value})} required /></label>
                <label className="field"><span className="field-label">رقم الجوال *</span><input className="input" value={courierForm.phone} onChange={e=>setCourierForm({...courierForm,phone:e.target.value})} required /></label>
                <label className="field"><span className="field-label">رقم الهوية *</span><input className="input" value={courierForm.idNumber} onChange={e=>setCourierForm({...courierForm,idNumber:e.target.value})} required /></label>
                <label className="field"><span className="field-label">نوع المركبة</span>
                  <select className="input" value={courierForm.vehicle} onChange={e=>setCourierForm({...courierForm,vehicle:e.target.value})}>
                    <option>دراجة</option><option>سيارة</option><option>مشياً</option>
                  </select>
                </label>
                <label className="field"><span className="field-label">كلمة مرور (لحساب Supabase إن وُجد)</span><input className="input" type="password" value={courierForm.password} onChange={e=>setCourierForm({...courierForm,password:e.target.value})} placeholder="اختياري في الوضع التجريبي" /></label>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'جارٍ الإرسال...' : 'تسجيل السائق'}</button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {!supabaseConfigured && <p className="field-hint">وضع تجريبي: Supabase غير مضبوط، سيتم حفظ الطلب محلياً.</p>}
            </form>
          )}

          {mode === 'admin' && (
            <form className="card landing-form landing-form-narrow" onSubmit={submitAdmin}>
              <div className="landing-form-head">
                <div>
                  <p className="vendor-kicker">دخول الإدارة</p>
                  <h2 className="section-title" style={{fontSize:22}}>لوحة الإدارة (هذا الجهاز فقط)</h2>
                  <p className="section-sub">هذه الصفحة محمية برمز محلي على جهاز المدير ولا تظهر للزوار.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <label className="field"><span className="field-label">رمز الإدارة</span><input className="input" type="password" value={pin} onChange={e=>setPin(e.target.value)} placeholder="أدخل الرمز" /></label>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit">دخول</button>
              </div>
              <p className="field-hint">الرمز الافتراضي: <code>2026</code> (يمكن تغييره عبر <code>VITE_ADMIN_PIN</code>).</p>
            </form>
          )}
        </main>

        <footer className="landing-footer">
          <span>© سوق أونلاين</span>
          <span className="soft">MVP تجريبي</span>
        </footer>
      </div>
    </div>
  );
}
