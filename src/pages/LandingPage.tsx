import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Store, Truck, ShoppingBag, ArrowLeft, BadgeCheck } from 'lucide-react';
import { useApp } from '../lib/store';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { toast } from '../components/Toast';
import { useAttemptLockout } from '../lib/lockout';
import { isLocalAdminHost } from '../lib/adminAccess';
import type { CategoryId } from '../lib/types';
import './LandingPage.css';

export function LandingPage() {
  const { enterAsGuest, registerStore, registerCourierLocal, categories, unlockAdmin } = useApp();
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const localAdmin = isLocalAdminHost();
  const [mode, setMode] = useState<'choose' | 'store' | 'courier' | 'admin'>(() => {
    if (localAdmin && searchParams.get('admin') === '1') return 'admin';
    const register = searchParams.get('register');
    if (register === 'store') return 'store';
    if (register === 'courier') return 'courier';
    return 'choose';
  });
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState('');
  // بوابة الإدارة مخفية عن الزوار: ٥ نقرات سريعة على شعار الموقع.
  const tapsRef = useRef({ count: 0, last: 0 });
  const storeLock = useAttemptLockout('store-register');
  const courierLock = useAttemptLockout('courier-register');
  const adminLock = useAttemptLockout('admin-pin');
  const [storeForm, setStoreForm] = useState({
    storeName: '', ownerName: '', phone: '', whatsapp: '', address: '', categoryId: 'restaurant' as CategoryId, password: '',
  });
  const [courierForm, setCourierForm] = useState({
    name: '', phone: '', vehicle: 'دراجة', idNumber: '', password: '',
  });

  const goGuest = () => { enterAsGuest(); nav('/', { replace: true }); };

  const pad = (n: number) => n.toLocaleString('ar-SA');

  const failWithLock = (lock: ReturnType<typeof useAttemptLockout>, message: string) => {
    const seconds = lock.registerFailure();
    toast(`${message} — لا يمكن المحاولة مرة أخرى إلا بعد ${pad(seconds)} ثانية.`, 'error');
  };

  const submitStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (storeLock.locked) { toast(`بيانات غير صحيحة. حاول بعد ${pad(storeLock.remainingSeconds)} ثانية.`, 'error'); return; }
    if (!storeForm.storeName.trim() || !storeForm.ownerName.trim() || !storeForm.phone.trim()) {
      failWithLock(storeLock, 'أكمل بيانات المتجر');
      return;
    }
    if (!/^[0-9+\s-]{9,15}$/.test(storeForm.phone.trim())) {
      failWithLock(storeLock, 'رقم الجوال غير صحيح');
      return;
    }
    if (supabaseConfigured && storeForm.password.length < 6) {
      failWithLock(storeLock, 'كلمة مرور حساب Supabase مطلوبة (6 أحرف على الأقل)');
      return;
    }
    if (storeForm.password && storeForm.password.length < 6) {
      failWithLock(storeLock, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    setBusy(true);
    try {
      if (supabaseConfigured && supabase) {
        const email = `${storeForm.phone.replace(/\D/g,'') || Date.now()}@souq-online.local`;
        const { data: auth, error } = await supabase.auth.signUp({ email, password: storeForm.password, options: { data: { role: 'vendor', name: storeForm.ownerName, phone: storeForm.phone } } });
        if (error) throw error;
        await supabase.from('stores').insert({
          owner_id: auth.user?.id || null,
          name: storeForm.storeName,
          category: storeForm.categoryId,
          description: 'متجر جديد بانتظار موافقة الإدارة.',
          address: storeForm.address || 'الخليل، فلسطين',
          whatsapp: storeForm.whatsapp || storeForm.phone,
          status: 'pending_review',
          plan: 'monthly',
          monthly_fee: 199,
          commission_rate: 5,
        });
      }
      // Always register locally so the demo works even without Supabase.
      registerStore({
        storeName: storeForm.storeName,
        ownerName: storeForm.ownerName,
        phone: storeForm.phone,
        whatsapp: storeForm.whatsapp || storeForm.phone,
        address: storeForm.address || 'الخليل، فلسطين',
        categoryId: storeForm.categoryId,
        plan: 'monthly',
      });
      storeLock.reset();
      toast('تم إرسال طلب تسجيل المتجر. بانتظار موافقة الإدارة.', 'success');
      nav('/vendor', { replace: true });
    } catch {
      failWithLock(storeLock, 'تعذر التسجيل بالبيانات المدخلة');
    } finally { setBusy(false); }
  };

  const submitCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (courierLock.locked) { toast(`بيانات غير صحيحة. حاول بعد ${pad(courierLock.remainingSeconds)} ثانية.`, 'error'); return; }
    if (!courierForm.name.trim() || !courierForm.phone.trim() || !courierForm.idNumber.trim()) {
      failWithLock(courierLock, 'أكمل بيانات السائق والهوية');
      return;
    }
    if (!/^[0-9+\s-]{9,15}$/.test(courierForm.phone.trim())) {
      failWithLock(courierLock, 'رقم الجوال غير صحيح');
      return;
    }
    if (supabaseConfigured && courierForm.password.length < 6) {
      failWithLock(courierLock, 'كلمة مرور حساب Supabase مطلوبة (6 أحرف على الأقل)');
      return;
    }
    if (courierForm.password && courierForm.password.length < 6) {
      failWithLock(courierLock, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    setBusy(true);
    try {
      if (supabaseConfigured && supabase) {
        const email = `${courierForm.phone.replace(/\D/g,'') || Date.now()}@courier.souq-online.local`;
        const { data: auth, error } = await supabase.auth.signUp({ email, password: courierForm.password, options: { data: { role: 'courier', name: courierForm.name, phone: courierForm.phone } } });
        if (error) throw error;
        await supabase.from('couriers').insert({
          user_id: auth.user?.id || null,
          full_name: courierForm.name,
          phone: courierForm.phone,
          vehicle: courierForm.vehicle,
          id_number: courierForm.idNumber,
          kyc_status: 'submitted',
        });
      }
      registerCourierLocal({ name: courierForm.name, phone: courierForm.phone, vehicle: courierForm.vehicle as 'دراجة'|'سيارة'|'مشياً', idNumber: courierForm.idNumber });
      courierLock.reset();
      toast('تم استلام طلب تسجيل السائق. بانتظار مراجعة الإدارة.', 'success');
      nav('/courier', { replace: true });
    } catch {
      failWithLock(courierLock, 'تعذر التسجيل بالبيانات المدخلة');
    } finally { setBusy(false); }
  };

  const submitAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localAdmin) { toast('صفحة الإدارة متاحة فقط على الجهاز المحلي.', 'error'); return; }
    if (adminLock.locked) { toast(`رمز غير صحيح. حاول بعد ${pad(adminLock.remainingSeconds)} ثانية.`, 'error'); return; }
    if (!pin.trim()) { failWithLock(adminLock, 'أدخل رمز الإدارة'); return; }
    if (unlockAdmin(pin)) {
      adminLock.reset();
      toast('تم فتح لوحة الإدارة على هذا الجهاز', 'success');
      nav('/admin', { replace: true });
    } else {
      failWithLock(adminLock, 'رمز الإدارة غير صحيح');
    }
  };

  return (
    <div className="landing">
      <div className="landing-bg" />
      <div className="landing-shell">
        <header className="landing-header">
          <div
            className="landing-brand"
            onClick={() => {
              const now = Date.now();
              const taps = tapsRef.current;
              if (now - taps.last > 2000) taps.count = 0;
              taps.last = now;
              taps.count += 1;
              if (taps.count >= 5) {
                taps.count = 0;
                if (localAdmin) setMode('admin');
              }
            }}
          >
            <span className="brand-mark"><ShoppingBag size={20} strokeWidth={2.2} /></span>
            <span className="brand-name">سوق <span className="brand-accent">أونلاين</span></span>
          </div>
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
                  <p className="section-sub">الخطة: <strong>اشتراك شهري 199 ₪</strong> لأول فترة، ثم يتحول تلقائياً إلى <strong>نسبة 5%</strong> على الطلبات.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <div className="form-grid">
                <label className="field"><span className="field-label">اسم المتجر *</span><input className="input" value={storeForm.storeName} onChange={e=>setStoreForm({...storeForm,storeName:e.target.value})} required /></label>
                <label className="field"><span className="field-label">اسم صاحب المتجر *</span><input className="input" value={storeForm.ownerName} onChange={e=>setStoreForm({...storeForm,ownerName:e.target.value})} required /></label>
                <label className="field"><span className="field-label">رقم الجوال *</span><input className="input" value={storeForm.phone} onChange={e=>setStoreForm({...storeForm,phone:e.target.value})} required placeholder="059xxxxxxx" /></label>
                <label className="field"><span className="field-label">رقم واتساب للتواصل</span><input className="input" value={storeForm.whatsapp} onChange={e=>setStoreForm({...storeForm,whatsapp:e.target.value})} placeholder="مثال: 97059xxxxxxx (اختياري)" /></label>
                <label className="field"><span className="field-label">الفئة</span>
                  <select className="input" value={storeForm.categoryId} onChange={e=>setStoreForm({...storeForm,categoryId:e.target.value as CategoryId})}>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="field field-full"><span className="field-label">عنوان المتجر / المدينة</span><input className="input" value={storeForm.address} onChange={e=>setStoreForm({...storeForm,address:e.target.value})} placeholder="مثال: حي المنصورة، الخليل، فلسطين" /></label>
                <label className="field"><span className="field-label">كلمة مرور (لحساب Supabase إن وُجد)</span><input className="input" type="password" value={storeForm.password} onChange={e=>setStoreForm({...storeForm,password:e.target.value})} placeholder={supabaseConfigured ? 'مطلوب (6 أحرف على الأقل)' : 'اختياري في الوضع التجريبي'} /></label>
              </div>
              <div className="landing-plan-note">
                <span className="plan-pill">الخطة</span>
                <span>شهري 199 ₪ للبداية → بعدها 5% عمولة على كل طلب. يتم التفعيل بعد موافقة الإدارة.</span>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy || storeLock.locked}>
                  {storeLock.locked ? `محظور مؤقتاً — ${pad(storeLock.remainingSeconds)} ث` : busy ? 'جارٍ الإرسال...' : 'إرسال طلب التسجيل'}
                </button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {storeLock.locked && <p className="lockout-note">بيانات خاطئة. التسجيل معطّل مؤقتاً — أعد المحاولة بعد {pad(storeLock.remainingSeconds)} ثانية.</p>}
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
                <button className="btn btn-primary" type="submit" disabled={busy || courierLock.locked}>
                  {courierLock.locked ? `محظور مؤقتاً — ${pad(courierLock.remainingSeconds)} ث` : busy ? 'جارٍ الإرسال...' : 'تسجيل السائق'}
                </button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {courierLock.locked && <p className="lockout-note">بيانات خاطئة. التسجيل معطّل مؤقتاً — أعد المحاولة بعد {pad(courierLock.remainingSeconds)} ثانية.</p>}
              {!supabaseConfigured && <p className="field-hint">وضع تجريبي: Supabase غير مضبوط، سيتم حفظ الطلب محلياً.</p>}
            </form>
          )}

          {mode === 'admin' && localAdmin && (
            <form className="card landing-form landing-form-narrow" onSubmit={submitAdmin}>
              <div className="landing-form-head">
                <div>
                  <p className="vendor-kicker">دخول الإدارة</p>
                  <h2 className="section-title" style={{fontSize:22}}>لوحة الإدارة (هذا الجهاز فقط)</h2>
                  <p className="section-sub">هذه الصفحة محمية برمز محلي على جهاز المدير ولا تظهر للزوار.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <label className="field"><span className="field-label">رمز الإدارة</span><input className="input" type="password" value={pin} onChange={e=>setPin(e.target.value)} placeholder="أدخل الرمز" disabled={adminLock.locked} /></label>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={adminLock.locked}>
                  {adminLock.locked ? `محظور مؤقتاً — ${pad(adminLock.remainingSeconds)} ث` : 'دخول'}
                </button>
              </div>
              {adminLock.locked && <p className="lockout-note">رمز خاطئ. الدخول معطّل مؤقتاً — أعد المحاولة بعد {pad(adminLock.remainingSeconds)} ثانية.</p>}
              <p className="field-hint">هذه الصفحة محلية فقط (localhost) ولا تعمل على الرابط العام.</p>
              <p className="field-hint">الرمز يُضبط عبر المتغير <code>VITE_ADMIN_PIN</code> على جهاز المدير. لا تشاركه.</p>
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
