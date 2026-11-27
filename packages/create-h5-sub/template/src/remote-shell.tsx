/**
 * 子应用壳。路由、页面和图片放在这份异步包里，首屏同步包不再带 react-router。
 */
import {
  authStore,
  demoSession,
  getRuntimeConfig,
  navStore,
  joinClass,
  siteAssetUrl,
  uiStore,
  type RemoteAppProps,
} from '@micro-ky/utils';
import { CsrLink, CsrRouter, PageRoutes } from '@micro-ky/components/csr';
import logo from '@site/logo.svg';
import i18n from 'i18next';
import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatch } from 'react-router';
import styles from '@/App.module.scss';
import en from '@/locales/en.json';
import zhCN from '@/locales/zh-CN.json';
import { pageRoutes, preloadPage } from '@/routes';

/**
 * 往主应用的 i18n 单例里注册 `__REMOTE_KEY__` 文案；重复调用会被 addResourceBundle 覆盖合并。
 */
function ensureNs(force = false) {
  if (!force && i18n.hasResourceBundle('zh-CN', '__REMOTE_KEY__')) return;
  i18n.addResourceBundle('zh-CN', '__REMOTE_KEY__', zhCN, true, true);
  i18n.addResourceBundle('en', '__REMOTE_KEY__', en, true, true);
}

ensureNs();

if (process.env.NODE_ENV !== 'production') {
  type LocaleHot = { accept: (deps: string[], cb: () => void) => void };
  /** 文案文件变了要写回 i18n。只换模块不会让已经挂上的字重绘。生产构建会去掉这段。 */
  const localeHot = (import.meta as ImportMeta & { webpackHot?: LocaleHot }).webpackHot;
  if (localeHot) {
    localeHot.accept(['@/locales/zh-CN.json', '@/locales/en.json'], () => {
      ensureNs(true);
      i18n.emit('languageChanged', i18n.language);
    });
  }
}

/**
 * 子应用壳界面：标题、会话操作、导航与当前页。
 * 挂载后派发 `mf-remote-ready`，通知主应用可预取其它 remote。
 */
const Shell = observer(function Shell() {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('mf-remote-ready', { detail: { key: '__REMOTE_KEY__' } }));
  }, []);
  const { t } = useTranslation(['__REMOTE_KEY__', 'common']);
  const runtime = getRuntimeConfig();
  const session = authStore.data.session;
  const sessionName = session
    ? session.user.id === 'demo-001'
      ? t('auth.demoName', { ns: 'common' })
      : session.user.name
    : null;
  const home = useMatch({ path: '/', end: true });
  const match = useMatch('/match/:id');
  const odds = useMatch('/odds');

  return (
    <section className={styles.wrap}>
      <span className={styles.tag}>
        <img className={styles.logo} src={siteAssetUrl(logo)} alt='' width={16} height={16} />
        __CSS_PREFIX__ · {t(`site.${runtime.siteId}`, { ns: 'common' })} · {runtime.appEnv} ·{' '}
        {runtime.runMode}
      </span>
      <h2>{t('title')}</h2>
      <div className={styles.session}>
        <span>
          {sessionName
            ? t('auth.hello', { ns: 'common', name: sessionName })
            : t('auth.guest', { ns: 'common' })}
        </span>
        {session ? (
          <button type='button' className={styles.sessionBtn} onClick={() => authStore.logout()}>
            {t('auth.logout', { ns: 'common' })}
          </button>
        ) : (
          <button
            type='button'
            className={styles.sessionBtn}
            onClick={() => authStore.login(demoSession)}
          >
            {t('auth.login', { ns: 'common' })}
          </button>
        )}
        <button
          type='button'
          className={styles.sessionBtn}
          onClick={() => uiStore.showToast({ message: t('bridge.toast'), level: 'success' })}
        >
          {t('bridge.toast')}
        </button>
        <button
          type='button'
          className={styles.sessionBtn}
          onClick={() => navStore.push('/activity')}
        >
          {t('bridge.gotoActivity')}
        </button>
      </div>
      <nav className={styles.tabs}>
        <CsrLink to='/' className={joinClass(styles.tab, home ? styles.active : false)}>
          {t('nav.home')}
        </CsrLink>
        <CsrLink
          to='/match/football'
          className={joinClass(styles.tab, match ? styles.active : false)}
          onPrefetch={() => void preloadPage('/match/football')}
        >
          {t('nav.match')}
        </CsrLink>
        <CsrLink
          to='/odds'
          className={joinClass(styles.tab, odds ? styles.active : false)}
          onPrefetch={() => void preloadPage('/odds')}
        >
          {t('nav.odds')}
        </CsrLink>
      </nav>
      <PageRoutes
        routes={pageRoutes}
        fallback={<p className={styles.pending}>{t('pageLoading')}</p>}
      />
    </section>
  );
});

/**
 * 按 basename 挂上本子应用路由；单独打开时 basename 为 `/`。
 * @param props.basename - React Router basename
 * @param props.pathname - 当前路径（主应用传入以保持同步）
 */
export default function RemoteShell({ basename, pathname, active }: RemoteAppProps) {
  return (
    <CsrRouter basename={basename} pathname={pathname} active={active}>
      <Shell />
    </CsrRouter>
  );
}
