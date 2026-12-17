import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import './AuthPanel.css';

const EMPTY = { firstName: '', lastName: '', email: '', password: '', companyName: '', taxId: '', companyPhone: '' };

export default function AuthPanel() {
  const { t, i18n } = useTranslation();
  const { panelOpen, authReason, closeAuth, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [accountType, setAccountType] = useState('personal');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!panelOpen) { setError(''); setForm(EMPTY); setMode('login'); setAccountType('personal'); }
    const onKey = (e) => e.key === 'Escape' && closeAuth();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen, closeAuth]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isLogin = mode === 'login';
  const isBusiness = !isLogin && accountType === 'business';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isLogin) await login(form.email, form.password);
      else {
        const { companyName, taxId, companyPhone, ...personal } = form;
        await register({
          ...personal,
          language: i18n.language,
          ...(isBusiness ? { accountType: 'business', companyName, taxId, companyPhone } : {}),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`auth ${panelOpen ? 'is-open' : ''}`} aria-hidden={!panelOpen}>
      <div className="auth__backdrop" onClick={closeAuth} />
      <aside className="auth__panel" role="dialog" aria-modal="true" aria-label={t(isLogin ? 'auth.loginTitle' : 'auth.registerTitle')}>
        <div className="auth__top">
          <h2>{t(isLogin ? 'auth.loginTitle' : 'auth.registerTitle')}</h2>
          <button className="nav-link" onClick={closeAuth}>{t('nav.close')}</button>
        </div>

        {authReason && <p className="auth__reason" role="status">{t(`auth.reasons.${authReason}`)}</p>}

        <form onSubmit={submit} className="auth__form">
          {!isLogin && (
            <div className="auth__type" role="radiogroup" aria-label={t('auth.accountType')}>
              {['personal', 'business'].map((type) => (
                <button key={type} type="button" role="radio" aria-checked={accountType === type}
                  className={accountType === type ? 'is-active' : ''} onClick={() => setAccountType(type)}>
                  <strong>{t(`auth.types.${type}`)}</strong>
                  <span>{t(`auth.types.${type}Hint`)}</span>
                </button>
              ))}
            </div>
          )}
          {isBusiness && (
            <>
              <Field label={t('auth.companyName')} value={form.companyName} onChange={set('companyName')} autoComplete="organization" maxLength={120} />
              <div className="auth__row">
                <Field label={t('auth.taxId')} value={form.taxId} onChange={set('taxId')} maxLength={40} />
                <Field label={t('auth.companyPhone')} type="tel" dir="ltr" value={form.companyPhone} onChange={set('companyPhone')} autoComplete="tel" maxLength={20} />
              </div>
            </>
          )}
          {!isLogin && (
            <div className="auth__row">
              <Field label={t('auth.firstName')} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={60} />
              <Field label={t('auth.lastName')} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={60} />
            </div>
          )}
          <Field label={t('auth.email')} type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          <Field label={t('auth.password')} type="password" value={form.password} onChange={set('password')}
            autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={6} />
          {isBusiness && <p className="auth__hint">{t('auth.businessReview')}</p>}

          {error && <p className="auth__error" role="alert">{error}</p>}

          <button className="btn btn--dark" disabled={busy}>
            {busy ? t('auth.loading') : t(isLogin ? 'auth.submitLogin' : 'auth.submitRegister')}
          </button>
        </form>

        <p className="auth__switch">
          {t(isLogin ? 'auth.noAccount' : 'auth.haveAccount')}{' '}
          <button type="button" onClick={() => { setMode(isLogin ? 'register' : 'login'); setError(''); }}>
            {t(isLogin ? 'auth.toRegister' : 'auth.toLogin')}
          </button>
        </p>
      </aside>
    </div>
  );
}

function Field({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required {...props} />
    </label>
  );
}
