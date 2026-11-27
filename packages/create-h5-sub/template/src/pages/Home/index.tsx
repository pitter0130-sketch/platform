/**
 * 体育首页（跟 App 打在一起，进子应用立刻有赛事列表）。
 */
import { useHttp } from '@micro-ky/utils';
import { CsrLink } from '@micro-ky/components/csr';
import { SiteImage } from '@micro-ky/components/image';
import banner from '@app/banner.jpg?thumb';
import { useTranslation } from 'react-i18next';
import styles from '@/App.module.scss';
import { preloadPage } from '@/page-context';

/**
 * 子应用首页（与壳同步打包，进入即可看到列表）。
 */
export default function Home() {
  const { t } = useTranslation('__REMOTE_KEY__');
  const { data: health, error: healthError, isLoading: healthLoading } = useHttp<{ ok?: boolean; error?: string }>(
    'sub-health:__REMOTE_KEY__',
    { url: '/api/health', parse: 'json', silent: true },
  );

  return (
    <>
      <SiteImage className={styles.shot} src={banner} alt='' />
      <p>{t('desc')}</p>
      <p>{t('api')}: /api/health</p>
      <p>
        {healthLoading ? t('apiLoading') : health?.ok ? t('apiOk') : `${t('apiFail')}: ${healthError?.message || health?.error || ''}`}
      </p>
      <div className={styles.list}>
        <CsrLink
          className={styles.item}
          to='/match/football'
          onPrefetch={() => void preloadPage('/match/football')}
        >
          {t('item1')}
        </CsrLink>
        <CsrLink
          className={styles.item}
          to='/match/basketball'
          onPrefetch={() => void preloadPage('/match/football')}
        >
          {t('item2')}
        </CsrLink>
        <CsrLink className={styles.item} to='/odds' onPrefetch={() => void preloadPage('/odds')}>
          {t('nav.odds')}
        </CsrLink>
      </div>
    </>
  );
}
