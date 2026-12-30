import { FormEvent, useState } from 'react';
import { LogIn, Mail, Lock, UserPlus, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Language } from '../../types/parcel';

interface AuthModalProps {
  lang: Language;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignUp: (email: string, password: string) => Promise<{ ok: boolean; error?: string; session?: unknown }>;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const ALLOWED_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.fr',
  'hotmail.com',
  'hotmail.fr',
  'outlook.com',
  'outlook.fr',
  'live.com',
  'live.fr',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
]);

function isAllowedEmailDomain(email: string): boolean {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  return ALLOWED_DOMAINS.has(parts[1]);
}

export function AuthModal({ lang, onSignIn, onSignUp, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEscapeKey(onClose);

  const labels =
    lang === 'ar'
      ? {
          loginTitle: 'تسجيل الدخول',
          signupTitle: 'إنشاء حساب جديد',
          subtitle: 'احفظ طرودك في حسابك وتابعها من أي جهاز',
          email: 'البريد الإلكتروني',
          password: 'كلمة المرور (6 أحرف على الأقل)',
          loginBtn: 'دخول',
          signupBtn: 'إنشاء الحساب',
          switchToSignup: 'ما عندكش حساب؟ افتح حساب جديد',
          switchToLogin: 'عندك حساب؟ سجل الدخول',
          loginSuccess: 'تم تسجيل الدخول ومزامنة طرودك',
          signupSuccess: 'تم إنشاء الحساب بنجاح!',
          confirmEmailNote: 'تم إرسال رابط التفعيل لبريدك الإلكتروني! افتح بريدك وأكّد حسابك ثم سجل الدخول.',
          invalidDomain: 'يرجى استخدام بريد إلكتروني رسمي (Gmail, Outlook, Yahoo, Hotmail, iCloud...)',
          emailNotConfirmed: 'حسابك غير مفعّل بعد. افتح بريدك الإلكتروني واضغط على رابط التفعيل أولاً.',
          loading: 'جاري التحميل...',
        }
      : lang === 'fr'
      ? {
          loginTitle: 'Connexion',
          signupTitle: 'Créer un compte',
          subtitle: 'Synchronisez vos colis sur tous vos appareils',
          email: 'Adresse e-mail',
          password: 'Mot de passe (6 caractères min.)',
          loginBtn: 'Se connecter',
          signupBtn: 'Créer le compte',
          switchToSignup: 'Pas de compte ? Créer un compte',
          switchToLogin: 'Déjà un compte ? Se connecter',
          loginSuccess: 'Connecté et colis synchronisés',
          signupSuccess: 'Compte créé avec succès !',
          confirmEmailNote: 'Lien de confirmation envoyé ! Vérifiez votre boîte mail puis connectez-vous.',
          invalidDomain: 'Veuillez utiliser un fournisseur e-mail reconnu (Gmail, Outlook, Yahoo, Hotmail, iCloud...)',
          emailNotConfirmed: 'Compte non confirmé. Vérifiez votre boîte mail et cliquez sur le lien de validation.',
          loading: 'Chargement...',
        }
      : {
          loginTitle: 'Sign In',
          signupTitle: 'Create Account',
          subtitle: 'Sync your parcels across all your devices',
          email: 'Email address',
          password: 'Password (min. 6 characters)',
          loginBtn: 'Sign In',
          signupBtn: 'Create Account',
          switchToSignup: "Don't have an account? Sign up",
          switchToLogin: 'Already have an account? Sign in',
          loginSuccess: 'Signed in and parcels synced',
          signupSuccess: 'Account created successfully!',
          confirmEmailNote: 'Confirmation link sent! Please verify your email inbox before signing in.',
          invalidDomain: 'Please use a valid email provider (Gmail, Outlook, Yahoo, Hotmail, iCloud...)',
          emailNotConfirmed: 'Email not confirmed yet. Please check your inbox and click the confirmation link.',
          loading: 'Loading...',
        };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAllowedEmailDomain(email)) {
      setErrorMsg(labels.invalidDomain);
      return;
    }

    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await onSignIn(email, password);
        if (!res.ok) {
          if (res.error?.toLowerCase().includes('email not confirmed')) {
            setErrorMsg(labels.emailNotConfirmed);
          } else {
            setErrorMsg(res.error || 'Authentication failed');
          }
          return;
        }
        onSuccess(labels.loginSuccess);
        onClose();
      } else {
        const res = await onSignUp(email, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Sign up failed');
          return;
        }
        onSuccess(res.session ? labels.signupSuccess : labels.confirmEmailNote);
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-md rounded-3xl p-6 space-y-5 shadow-2xl border border-slate-200/80 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {mode === 'login' ? labels.loginTitle : labels.signupTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{labels.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[var(--accent)]" />
              {labels.email}
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[var(--accent)]" />
              {labels.password}
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
          >
            {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {submitting ? labels.loading : mode === 'login' ? labels.loginBtn : labels.signupBtn}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setErrorMsg(null);
            }}
            className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
          >
            {mode === 'login' ? labels.switchToSignup : labels.switchToLogin}
          </button>
        </div>
      </div>
    </div>
  );
}
