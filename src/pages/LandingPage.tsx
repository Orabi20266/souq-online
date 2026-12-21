import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Store, Truck, ShoppingBag, ArrowLeft, BadgeCheck, LogIn } from 'lucide-react';
import { useApp } from '../lib/store';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { toast } from '../components/Toast';
import { useAttemptLockout } from '../lib/lockout';
import { authEmailFor, saveLocalCredential, verifyLocalCredential, type CredentialRole } from '../lib/credentials';
import { isLocalAdminHost } from '../lib/adminAccess';
import type { CategoryId } from '../lib/types';
import './LandingPage.css';

export function LandingPage() {
  const { enterAsGuest, signInExisting, registerStore, registerCourierLocal, categories, unlockAdmin } = useApp();
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const localAdmin = isLocalAdminHost();
  const [mode, setMode] = useState<'choose' | 'signup' | 'store' | 'courier' | 'signin' | 'admin'>(() => {
    if (localAdmin && searchParams.get('admin') === '1') return 'admin';
    const register = searchParams.get('register');
    if (register === 'signup') return 'signup';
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
  const signinLock = useAttemptLockout('signin');
  const adminLock = useAttemptLockout('admin-pin');
  const [storeForm, setStoreForm] = useState({
    storeName: '', ownerName: '', phone: '', whatsapp: '', address: '', categoryId: 'restaurant' as CategoryId, password: '',
  });
  const [courierForm, setCourierForm] = useState({
    name: '', phone: '', vehicle: 'دراجة', idNumber: '', password: '',
  });
  const [signinForm, setSigninForm] = useState<{ role: CredentialRole; phone: string; password: string }>({
    role: 'vendor', phone: '', password: '',
  });

  const goGuest = () => { enterAsGuest(); nav('/', { replace: true }); };

  const pad = (n: number) => n.toLocaleString('ar-SA');

  type Lock = ReturnType<typeof useAttemptLockout>;
  const lockText = (lock: Lock) => lock.isDayLock
    ? `قُفل بعد ${pad(5)} محاولات خاطئة — يعود خلال ${lock.remainingLabel}`
    : `محظور ${lock.remainingLabel}`;

  /** كلمة مرور قوية: ٨ أحرف على الأقل، مع حرف ورقم. */
  const passwordProblem = (password: string) => {
    if (password.length < 8) return 'كلمة المرور يجب أن تكون ٨ أحرف على الأقل';
    if (!/[0-9]/.test(password) || !/[^0-9]/.test(password)) return 'كلمة المرور يجب أن تحتوي حرفاً ورقماً';
    return '';
  };

  const failWithLock = (lock: Lock, message: string) => {
    const result = lock.registerFailure();
    toast(
      result.severe
        ? `${message} — تجاوزت ٥ محاولات خاطئة، العداد مقفل ليوم كامل.`
        : `${message} — لا يمكن المحاولة قبل ${pad(result.seconds)} ثانية.`,
      'error',
    );
  };

  const submitStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (storeLock.locked) { toast(`بيانات خاطئة متكررة — ${lockText(storeLock)}.`, 'error'); return; }
    if (!storeForm.storeName.trim() || !storeForm.ownerName.trim() || !storeForm.phone.trim()) {
      failWithLock(storeLock, 'أكمل بيانات المتجر');
      return;
    }
    if (!/^[0-9+\s-]{9,15}$/.test(storeForm.phone.trim())) {
      failWithLock(storeLock, 'رقم الجوال غير صحيح');
      return;
    }
    const passwordIssue = passwordProblem(storeForm.password);
    if (passwordIssue) { failWithLock(storeLock, passwordIssue); return; }
    setBusy(true);
    try {
      if (supabaseConfigured && supabase) {
        // Supabase Auth يخزّن كلمة المرور كـ hash على الخادم — لا نرسلها لأي مكان آخر.
        const email = await authEmailFor('vendor', storeForm.phone);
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
      // الوضع التجريبي فقط: حفظ هاش مشفّر بدل كلمة المرور الصريحة.
      if (!supabaseConfigured || !supabase) {
        await saveLocalCredential('vendor', storeForm.phone, storeForm.password);
      }
      setStoreForm((f) => ({ ...f, password: '' }));
      storeLock.reset();
      toast('تم إرسال طلب تسجيل المتجر. بانتظار موافقة الإدارة.', 'success');
      nav('/vendor', { replace: true });
    } catch {
      failWithLock(storeLock, 'تعذر التسجيل بالبيانات المدخلة');
    } finally { setBusy(false); }
  };

  const submitCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (courierLock.locked) { toast(`بيانات خاطئة متكررة — ${lockText(courierLock)}.`, 'error'); return; }
    if (!courierForm.name.trim() || !courierForm.phone.trim() || !courierForm.idNumber.trim()) {
      failWithLock(courierLock, 'أكمل بيانات السائق والهوية');
      return;
    }
    if (!/^[0-9+\s-]{9,15}$/.test(courierForm.phone.trim())) {
      failWithLock(courierLock, 'رقم الجوال غير صحيح');
      return;
    }
    const courierPasswordIssue = passwordProblem(courierForm.password);
    if (courierPasswordIssue) { failWithLock(courierLock, courierPasswordIssue); return; }
    setBusy(true);
    try {
      if (supabaseConfigured && supabase) {
        const email = await authEmailFor('courier', courierForm.phone);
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
      if (!supabaseConfigured || !supabase) {
        await saveLocalCredential('courier', courierForm.phone, courierForm.password);
      }
      setCourierForm((f) => ({ ...f, password: '' }));
      courierLock.reset();
      toast('تم استلام طلب تسجيل السائق. بانتظار مراجعة الإدارة.', 'success');
      nav('/courier', { replace: true });
    } catch {
      failWithLock(courierLock, 'تعذر التسجيل بالبيانات المدخلة');
    } finally { setBusy(false); }
  };

  const submitSignin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signinLock.locked) { toast(`محاولات خاطئة متكررة — ${lockText(signinLock)}.`, 'error'); return; }
    if (!signinForm.phone.trim() || !signinForm.password) {
      failWithLock(signinLock, 'أدخل الجوال وكلمة المرور');
      return;
    }
    const issue = passwordProblem(signinForm.password);
    if (issue) { failWithLock(signinLock, issue); return; }
    setBusy(true);
    try {
      let ok = false;
      if (supabaseConfigured && supabase) {
        const email = await authEmailFor(signinForm.role, signinForm.phone);
        const { error } = await supabase.auth.signInWithPassword({ email, password: signinForm.password });
        ok = !error;
      } else {
        ok = await verifyLocalCredential(signinForm.role, signinForm.phone, signinForm.password);
      }
      if (!ok) {
        failWithLock(signinLock, 'الجوال أو كلمة المرور غير صحيحة');
        return;
      }
      signInExisting(signinForm.role, signinForm.phone);
      signinLock.reset();
      setSigninForm((f) => ({ ...f, password: '' }));
      toast('تم الدخول بنجاح', 'success');
      // انتظر حتى يُلتزم تحديث الدور في السياق قبل التنقل، وإلا قد يعيد التوجيه للرئيسية.
      const target = signinForm.role === 'vendor' ? '/vendor' : '/courier';
      window.setTimeout(() => nav(target, { replace: true }), 0);
    } catch {
      failWithLock(signinLock, 'تعذر التحقق من بيانات الدخول');
    } finally {
      setBusy(false);
    }
  };

  const submitAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localAdmin) { toast('صفحة الإدارة متاحة فقط على الجهاز المحلي.', 'error'); return; }
    if (adminLock.locked) { toast(`رمز خاطئ متكرر — ${lockText(adminLock)}.`, 'error'); return; }
    if (!pin.trim()) { failWithLock(adminLock, 'أدخل رمز الإدارة'); return; }
    if (await unlockAdmin(pin)) {
      adminLock.reset();
      setPin('');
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
              <button className="landing-card card" onClick={() => setMode('signup')}>
                <span className="landing-card-icon tone-brand"><BadgeCheck size={26} /></span>
                <div className="landing-card-body">
                  <h2>إنشاء حساب</h2>
                  <p>أنشئ حساباً جديداً كمتجر أو كعامل توصيل، ثم فعّل حسابك وابدأ العمل.</p>
                </div>
                <span className="landing-card-arrow"><ArrowLeft size={18} /></span>
              </button>

              <button className="landing-card card" onClick={() => setMode('signin')}>
                <span className="landing-card-icon tone-gold"><LogIn size={26} /></span>
                <div className="landing-card-body">
                  <h2>دخول تاجر / سائق</h2>
                  <p>سجّل الدخول بجوالك وكلمة المرور المحفوظة كـ hash. محاولات خاطئة محدودة ومقفلة.</p>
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

          {mode === 'signup' && (
            <div className="landing-cards">
              <div className="landing-form-head" style={{ marginBottom: 4 }}>
                <div>
                  <p className="vendor-kicker">إنشاء حساب جديد</p>
                  <h2 className="section-title" style={{ fontSize: 22 }}>اختر نوع الحساب</h2>
                  <p className="section-sub">أنشئ حساب متجر لعرض منتجاتك، أو حساب عامل توصيل لاستقبال الطلبات.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('signup')}>رجوع</button>
              </div>

              <button className="landing-card card" onClick={() => setMode('store')}>
                <span className="landing-card-icon tone-brand"><Store size={26} /></span>
                <div className="landing-card-body">
                  <h2>إنشاء حساب متجر</h2>
                  <p>سجّل متجرك واعرض منتجاتك. اشتراك شهري 199 ₪ لأول فترة ثم 5% عمولة.</p>
                </div>
                <span className="landing-card-arrow"><ArrowLeft size={18} /></span>
              </button>

              <button className="landing-card card" onClick={() => setMode('courier')}>
                <span className="landing-card-icon tone-gold"><Truck size={26} /></span>
                <div className="landing-card-body">
                  <h2>إنشاء حساب عامل توصيل</h2>
                  <p>سجّل كسائق توصيل، ارفع هويتك، وبعد اعتماد الإدارة استقبل الطلبات القريبة.</p>
                </div>
                <span className="landing-card-arrow"><ArrowLeft size={18} /></span>
              </button>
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
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('signup')}>رجوع</button>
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
                <label className="field"><span className="field-label">كلمة المرور *</span><input className="input" type="password" value={storeForm.password} onChange={e=>setStoreForm({...storeForm,password:e.target.value})} placeholder="٨ أحرف على الأقل (حرف + رقم)" autoComplete="new-password" /></label>
              </div>
              <div className="landing-plan-note">
                <span className="plan-pill">الخطة</span>
                <span>شهري 199 ₪ للبداية → بعدها 5% عمولة على كل طلب. يتم التفعيل بعد موافقة الإدارة.</span>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy || storeLock.locked}>
                  {storeLock.locked ? lockText(storeLock) : busy ? 'جارٍ الإرسال...' : 'إرسال طلب التسجيل'}
                </button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {storeLock.locked && <p className="lockout-note">بيانات خاطئة — {lockText(storeLock)}. متبقٍ {pad(storeLock.attemptsLeft)} محاولات قبل القفل اليومي.</p>}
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
                <label className="field"><span className="field-label">كلمة المرور *</span><input className="input" type="password" value={courierForm.password} onChange={e=>setCourierForm({...courierForm,password:e.target.value})} placeholder="٨ أحرف على الأقل (حرف + رقم)" autoComplete="new-password" /></label>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy || courierLock.locked}>
                  {courierLock.locked ? lockText(courierLock) : busy ? 'جارٍ الإرسال...' : 'تسجيل السائق'}
                </button>
                <button type="button" className="btn btn-outline" onClick={goGuest}>المتابعة كزبون بدلاً من ذلك</button>
              </div>
              {courierLock.locked && <p className="lockout-note">بيانات خاطئة — {lockText(courierLock)}. متبقٍ {pad(courierLock.attemptsLeft)} محاولات قبل القفل اليومي.</p>}
              {!supabaseConfigured && <p className="field-hint">وضع تجريبي: Supabase غير مضبوط، سيتم حفظ الطلب محلياً.</p>}
            </form>
          )}

          {mode === 'signin' && (
            <form className="card landing-form landing-form-narrow" onSubmit={submitSignin}>
              <div className="landing-form-head">
                <div>
                  <p className="vendor-kicker">دخول الحساب</p>
                  <h2 className="section-title" style={{fontSize:22}}>دخول تاجر / سائق</h2>
                  <p className="section-sub">بيانات الدخول محفوظة كـ hash؛ لا تُخزَّن كلمة المرور كنص صريح.</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('choose')}>رجوع</button>
              </div>
              <label className="field"><span className="field-label">نوع الحساب</span>
                <select
                  className="input"
                  value={signinForm.role}
                  onChange={(e) => setSigninForm({ ...signinForm, role: e.target.value as CredentialRole })}
                >
                  <option value="vendor">تاجر</option>
                  <option value="courier">سائق توصيل</option>
                </select>
              </label>
              <label className="field"><span className="field-label">رقم الجوال *</span><input className="input" value={signinForm.phone} onChange={(e) => setSigninForm({ ...signinForm, phone: e.target.value })} placeholder="059xxxxxxx" autoComplete="username" /></label>
              <label className="field"><span className="field-label">كلمة المرور *</span><input className="input" type="password" value={signinForm.password} onChange={(e) => setSigninForm({ ...signinForm, password: e.target.value })} placeholder="كلمة المرور" autoComplete="current-password" disabled={signinLock.locked} /></label>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={busy || signinLock.locked}>
                  {signinLock.locked ? lockText(signinLock) : busy ? 'جارٍ التحقق...' : 'دخول'}
                </button>
              </div>
              {signinLock.locked && <p className="lockout-note">محاولات خاطئة — {lockText(signinLock)}. متبقٍ {pad(signinLock.attemptsLeft)} محاولات قبل القفل اليومي.</p>}
              <p className="field-hint">بعد ٥ محاولات فاشلة يُقفل الدخول ٢٤ ساعة. كل محاولة فاشلة تفرض انتظار ١٠ ثوانٍ.</p>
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
                  {adminLock.locked ? lockText(adminLock) : 'دخول'}
                </button>
              </div>
              {adminLock.locked && <p className="lockout-note">رمز خاطئ — {lockText(adminLock)}. متبقٍ {pad(adminLock.attemptsLeft)} محاولات قبل القفل اليومي.</p>}
              <p className="field-hint">هذه الصفحة محلية فقط (localhost) ولا تعمل على الرابط العام.</p>
              <p className="field-hint">يُفضَّل ضبط <code>VITE_ADMIN_PIN_HASH</code> (SHA-256) بدل الرمز الصريح. بعد ٥ أخطاء يُقفل الدخول ٢٤ ساعة.</p>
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
