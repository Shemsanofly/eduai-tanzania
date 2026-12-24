import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/i18n';

export function LanguageSwitch({ onNavy = false }: { onNavy?: boolean }) {
  const { t, language } = useI18n();
  const { changeLanguage } = useAuth();
  return (
    <div role="group" aria-label={t('common.language')} className={`flex rounded-md border p-0.5 text-sm ${onNavy ? 'border-white/25' : 'border-line bg-white'}`}>
      {(['EN', 'SW'] as const).map((code) => {
        const active = language === code;
        return (
          <button key={code} type="button" lang={code.toLowerCase()} aria-pressed={active} aria-label={code === 'EN' ? 'English' : 'Kiswahili'} onClick={() => changeLanguage(code)}
            className={`min-h-8 rounded px-2.5 font-semibold transition-colors ${active ? (onNavy ? 'bg-white text-navy' : 'bg-navy text-white') : onNavy ? 'text-white/80 hover:text-white' : 'text-muted hover:text-navy'}`}>
            {code}
          </button>
        );
      })}
    </div>
  );
}
