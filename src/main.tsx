import { type HistoryMeta } from './history-meta';
import { journalCopy } from './journal-copy';
import { Orbit, useLive } from './Orbit';
import { eventTitle, timeLabel } from './history-meta';
import { inspectPushState, withPushRegistration } from './push-state';
import { ResetCalendar } from './ResetCalendar';
import { IconContext, iconDefaults, BookOpen, ArrowClockwise, ArrowUp, ArrowUpRight, ArrowRight, Bell, BellSlash, CheckCircle, CaretDown, Clock, ClockCounterClockwise, Globe, List, Newspaper, X } from './icons';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  historyCopy, localeConfig, localeOptions, localizedSourceTimezone, ui,
  type Locale,
} from './i18n';
import './orbit.css';
import { RadarGuides, guideUrl, guideName, guideTitle, topics } from './RadarGuides';


type Status = 'monitoring' | 'estimated' | 'confirmed' | 'reached' | 'superseded';
type Outcome = 'unverified' | 'as_announced' | 'revised' | 'cancelled';
type Announcement = { source: string; text: string; translation?: string; url: string; postedAt: string };
export type CurrentReset = {
  confirmationBasis?: 'owner_observed'; observationBasis?: 'owner_account' | 'user_report'; kind?: 'reset' | 'banked_reset' | 'rollout_observed' | 'reset_confirmed'; status: Status; headline?: string; resetAt: string | null; sourceTimezone: string | null;
  originalTimeText: string | null; scope?: string; announcement: Announcement | null;
  deadlineEstimated?: boolean; dateConfirmed?: boolean; timingSource?: Announcement; updatedAt: string; note?: string;
};
export type HistoryRecord = HistoryMeta & {
  id: string; targetAt: string; precision: 'estimated' | 'confirmed'; originalTimezone: string;
  originalTimeText: string; announcement: Announcement; outcome: Outcome; note: string; recordedAt: string;
};


const supportedLocales = new Set<Locale>(['en', 'zh-CN', 'zh-TW']);

function routeInfo() {
  const parts = window.location.pathname.split('/').filter(Boolean);
  const candidate = parts[0] as Locale | undefined;
  const locale = candidate && supportedLocales.has(candidate) ? candidate : 'en';
  const remaining = candidate && supportedLocales.has(candidate) ? parts.slice(1) : parts;
  const isHistory = remaining[0] === 'history';
  const index = topics.indexOf(remaining[1]);
  const section = remaining[0] === 'guides' ? 'guides' : isHistory ? 'history' : 'current';
  return {locale, isHistory, section, index} as const;
}

function pagePath(locale: Locale, isHistory: boolean) {
  if (locale === 'en') return isHistory ? '/history/' : '/';
  return `/${locale}/${isHistory ? 'history/' : ''}`;
}

function dateTime(value: string | null, locale: Locale, withSeconds = false) {
  if (!value) return '—';
  const config = localeConfig[locale];
  return new Intl.DateTimeFormat(config.intl, {
    year: 'numeric', month: locale === 'en' ? 'short' : 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: withSeconds ? '2-digit' : undefined,
    hour12: false, timeZone: config.timeZone, timeZoneName: 'short',
  }).format(new Date(value)).replace(/GMT/g, 'UTC');
}

function App() {
  const { locale, isHistory, section, index } = routeInfo();
  const copy = ui[locale];
  useEffect(() => {
    document.documentElement.lang = localeConfig[locale].htmlLang;
    document.title = section === 'guides' ? guideTitle(locale,index) : isHistory ? copy.titleHistory : copy.titleCurrent;
  }, [copy,locale,isHistory,section,index]);
  useEffect(() => {
    if (section !== 'current' || window.location.hash !== '#push-reminder') return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('push-reminder')?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [section]);

  return <>
    <a className="skip-link" href="#content">{copy.skip}</a>
    <Header locale={locale} active={section} index={index} />
    {section==='guides' ? <RadarGuides locale={locale} index={index}/> : isHistory ? <HistoryPage locale={locale} /> : <Orbit locale={locale} reminder={<PushReminder locale={locale} compact />} />}
    <PageTools locale={locale} />
    <Footer locale={locale} />
  </>;
}

function Header({ locale, active, index }: { locale: Locale; active: 'current' | 'history' | 'guides'; index:number }) {
  const copy = ui[locale];
  const selected = localeOptions.find((item) => item.code === locale)!;
  const isHistory = active === 'history';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const languageRef = useRef<HTMLDetailsElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function closeMenus(event: PointerEvent) {
      if (headerRef.current?.contains(event.target as Node)) return;
      setMobileNavOpen(false);
      languageRef.current?.removeAttribute('open');
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      const wasOpen = mobileNavOpen;
      setMobileNavOpen(false);
      languageRef.current?.removeAttribute('open');
      if (wasOpen) menuButtonRef.current?.focus();
    }
    document.addEventListener('pointerdown', closeMenus);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenus);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileNavOpen]);

  function toggleMobileNav() {
    languageRef.current?.removeAttribute('open');
    setMobileNavOpen((open) => !open);
  }

  return <header className="site-header" ref={headerRef}>
    <a className="wordmark" href={pagePath(locale, false)} aria-label="Codex Radar">
      <img src="/orbit.svg" alt="" width="38" height="38" /><span>Codex Radar</span>
    </a>
    <div className="header-actions">
      <nav id="primary-navigation" className={mobileNavOpen ? 'mobile-nav-open' : ''} aria-label="Primary navigation">
        <a onClick={() => setMobileNavOpen(false)} className={active === 'current' ? 'active' : ''} href={pagePath(locale, false)} aria-current={active === 'current' ? 'page' : undefined}><Newspaper size={16} />{copy.navCurrent}</a>
        <a onClick={() => setMobileNavOpen(false)} className={active === 'history' ? 'active' : ''} href={pagePath(locale, true)} aria-current={active === 'history' ? 'page' : undefined}><ClockCounterClockwise size={16} />{copy.navHistory}</a>
        <a onClick={() => setMobileNavOpen(false)} className={active === 'guides' ? 'active' : ''} href={guideUrl(locale)} aria-current={active === 'guides' ? 'page' : undefined}><BookOpen size={17}/>{guideName(locale)}</a>
      </nav>
      <details className="language-menu" ref={languageRef} onToggle={(event) => {
        if (event.currentTarget.open) setMobileNavOpen(false);
      }}>
        <summary aria-label={`${copy.language}: ${selected.label}`}><Globe size={19} aria-hidden="true" /><b className="language-full">{selected.label}</b><b className="language-short">{selected.shortLabel}</b><CaretDown size={13} aria-hidden="true" /></summary>
        <ul>
          {localeOptions.map((option) => <li key={option.code}>
            <a href={active==='guides'?guideUrl(option.code,index):pagePath(option.code,isHistory)} lang={localeConfig[option.code].htmlLang} aria-current={option.code === locale ? 'page' : undefined}>
              <span>{option.label}</span>{option.code === locale && <CheckCircle size={16} aria-hidden="true" />}
            </a>
          </li>)}
        </ul>
      </details>
      <button
        className="mobile-menu-toggle"
        type="button"
        ref={menuButtonRef}
        aria-expanded={mobileNavOpen}
        aria-controls="primary-navigation"
        aria-label={mobileNavOpen ? copy.navMenuClose : copy.navMenu}
        onClick={toggleMobileNav}
      >
        {mobileNavOpen ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
        <span>{copy.navMenu}</span>
      </button>
    </div>
  </header>;
}

type StoredPush = { endpoint: string; token: string };
type PushState = 'loading' | 'unsupported' | 'off' | 'on' | 'denied' | 'busy' | 'unavailable' | 'error';
// Retain the original browser key so existing subscribers can still opt out.
const pushStorageKey = 'crw-push-subscription-v1';

function applicationServerKey(value: string) {
  const padded = `${value}${'='.repeat((4 - value.length % 4) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function PushReminder({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const copy = ui[locale];
  const [state, setState] = useState<PushState>('loading');
  const [publicKey, setPublicKey] = useState('');

  async function readState() {
    return inspectPushState({
      supported: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
      permission: 'Notification' in window ? Notification.permission : 'default',
      getSubscription: async () => {
        const registration = await navigator.serviceWorker.getRegistration('/push-sw.js');
        return await registration?.pushManager.getSubscription() ?? null;
      },
      loadPublicKey: async () => {
        const response = await fetch('/api/push/config');
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('config unavailable');
        const config = await response.json() as { publicKey?: unknown };
        return config.publicKey;
      },
    });
  }

  useEffect(() => {
    let active = true;
    void readState().then((result) => {
      if (!active) return;
      setPublicKey(result.publicKey ?? '');
      setState(result.state);
    });
    return () => { active = false; };
  }, []);

  async function retry() {
    setState('loading');
    const result = await readState();
    setPublicKey(result.publicKey ?? '');
    setState(result.state);
  }

  async function enable() {
    setState('busy');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off');
        return;
      }
      const registration = await navigator.serviceWorker.register('/push-sw.js');
      await withPushRegistration({
        getSubscription: () => registration.pushManager.getSubscription(),
        createSubscription: () => registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(publicKey) }),
        registerSubscription: async (subscription) => {
          const response = await fetch('/api/push/subscribe', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ subscription: subscription.toJSON(), locale }),
          });
          if (!response.ok) throw new Error('subscribe failed');
          const result = await response.json() as { token: string };
          if (typeof result.token !== 'string' || !result.token) throw new Error('subscribe response invalid');
          localStorage.setItem(pushStorageKey, JSON.stringify({ endpoint: subscription.endpoint, token: result.token } satisfies StoredPush));
        },
      });
      setState('on');
    } catch {
      setState('error');
    }
  }

  async function disable() {
    setState('busy');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/push-sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      const stored = JSON.parse(localStorage.getItem(pushStorageKey) ?? 'null') as StoredPush | null;
      if (stored) {
        const response = await fetch('/api/push/unsubscribe', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(stored),
        });
        if (!response.ok) throw new Error('unsubscribe failed');
      }
      await subscription?.unsubscribe();
      localStorage.removeItem(pushStorageKey);
      await retry();
    } catch {
      setState('error');
    }
  }

  const isLocalPreview = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const localUnavailable = isLocalPreview && state === 'unavailable';
  const canRetry = !localUnavailable && (state === 'unavailable' || state === 'error');
  const message = state === 'on' ? copy.pushEnabled : state === 'denied' ? copy.pushDenied : state === 'unsupported' ? copy.pushUnsupported : state === 'unavailable' ? isLocalPreview ? copy.pushLocalPreview : copy.pushUnavailable : state === 'error' ? copy.pushError : copy.pushBody;
  const buttonLabel = localUnavailable ? copy.pushPreviewUnavailable : state === 'busy' || state === 'loading' ? copy.pushWorking : state === 'on' ? copy.pushDisable : canRetry ? copy.pushRetry : compact ? journalCopy[locale].enable : copy.pushEnable;
  const action = state === 'on' ? disable : canRetry ? retry : enable;
  const disabled = localUnavailable || state === 'loading' || state === 'busy' || state === 'unsupported' || state === 'denied';
  const ReminderIcon = state === 'on' ? BellSlash : canRetry ? ArrowClockwise : state === 'loading' || state === 'busy' ? Clock : Bell;
  if (compact) return <div className="reminder" id="push-reminder" data-push-state={state}>
    <button className="primary" type="button" onClick={action} disabled={disabled} aria-describedby="reminder-status"><ReminderIcon size={19} />{buttonLabel}</button>
    <span id="reminder-status" role="status">{state !== 'off' && state !== 'loading' ? message : ''}</span></div>;
  return <section className="push-reminder" id="push-reminder" aria-labelledby="push-reminder-title">
    <div className="push-icon" aria-hidden="true">
      <Bell size={26} />
    </div>
    <div><p className="section-label">{copy.pushLabel}</p><h2 id="push-reminder-title">{copy.pushTitle}</h2><p role="status">{message}</p></div>
    <button type="button" onClick={action} disabled={disabled}>
      <ReminderIcon size={18} />{buttonLabel}
    </button>
  </section>;
}

function HistoryPage({ locale }: { locale: Locale }) {
  const copy = ui[locale];
  const {data, error} = useLive(true);
  const records = data?.history;
  useEffect(() => {
    if (!records || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      target.scrollIntoView();
      target.focus({preventScroll:true});
    }
  }, [Boolean(records)]);
  if (error && !records) return <main id="content"><div className="load-error" role="alert"><strong>{copy.loadHistoryError}</strong><p>{copy.checkJson}</p></div></main>;
  if (!records) return <main id="content" className="loading" role="status">{copy.loadingHistory}</main>;

  const years = records.reduce<Record<string, HistoryRecord[]>>((groups, record) => {
    const year = String(new Date(record.targetAt).getUTCFullYear());
    (groups[year] ??= []).push(record);
    return groups;
  }, {});

  return <main id="content" className="history-page">

    <section className="history-intro">

      <h1>{copy.historyTitle}</h1>
      <p>{copy.historyIntro}</p>
      <div className="archive-stat"><strong>{String(records.length).padStart(2, '0')}</strong><span>{copy.recorded}</span></div>
    </section>

    {error && <p role="alert">{copy.loadHistoryError}</p>}<ResetCalendar records={records} locale={locale} />
    {records.length === 0 ? <section className="history-empty">
      <span aria-hidden="true">{copy.emptyNumber}</span><div><h2>{copy.emptyTitle}</h2><p>{copy.emptyBody}</p><a href={pagePath(locale, false)}>{copy.back}<ArrowRight size={18} /></a></div>
    </section> : <div className="timeline">
      {Object.entries(years).sort(([a], [b]) => Number(b) - Number(a)).map(([year, items]) => <section className="year-group" key={year} aria-labelledby={`year-${year}`}>
        <h2 id={`year-${year}`}>{year}</h2>
        <div>{items.map((record) => <HistoryItem key={record.id} record={record} locale={locale} />)}</div>
      </section>)}
    </div>}
  </main>;
}

function HistoryItem({ record, locale }: { record: HistoryRecord; locale: Locale }) {
  const copy = ui[locale];
  const date = new Date(record.targetAt);
  const localized = historyCopy[locale][record.id];
  const confirmedBankedReceipt = record.eventType === 'banked'
    && record.timeBasis === 'confirmation' && record.outcome === 'as_announced';
  const result = record.timeBasis === 'confirmation' && record.eventType==='reset' ? journalCopy[locale].completed : confirmedBankedReceipt ? copy.bankedConfirmedStatus : copy.outcome[record.outcome];
  const dateBlock = new Intl.DateTimeFormat(localeConfig[locale].intl, {
    month: '2-digit', day: '2-digit', timeZone: localeConfig[locale].timeZone,
  }).format(date);
  const weekday = new Intl.DateTimeFormat(localeConfig[locale].intl, {
    weekday: 'short', timeZone: localeConfig[locale].timeZone,
  }).format(date);
  return <article className="history-item" tabIndex={-1} id={record.id}>
    <div className="date-block"><strong>{dateBlock}</strong><span>{weekday}</span></div>
    <div className="timeline-mark"><i /></div>
    <div className="record-card">
      <div className="record-top"><span className={`precision ${record.precision}`}>{eventTitle(record,locale)} · {timeLabel(record.timeBasis,locale)}</span><span>{result}</span></div>
      <h3>{dateTime(record.targetAt, locale, true)}</h3>
      <p className="original-time">{copy.original}: {record.originalTimeText} · {localizedSourceTimezone(record.originalTimezone, locale)}</p>
      <p className="source-byline"><span>{copy.source}</span><strong>{record.announcement.source}</strong></p>
      <blockquote lang="en">“{record.announcement.text}”</blockquote>
      {localized?.context && <p>{localized.context}</p>}
      <p>{localized?.note ?? (locale==='en' ? record.note : timeLabel(record.timeBasis,locale))}</p>
      <a href={record.announcement.url} target="_blank" rel="noreferrer">{copy.viewPost}<ArrowUpRight size={16} /></a>
    </div>
  </article>;
}

function PageTools({ locale }: { locale: Locale }) {
  const [visible, setVisible] = useState(false);
  const [overContent, setOverContent] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  const labels: Record<Locale, { group: string; refresh: string; top: string; topShort: string }> = {
    en: { group: 'Page tools', refresh: 'Refresh', top: 'Back to top', topShort: 'Top' },
    'zh-CN': { group: '页面工具', refresh: '刷新', top: '返回顶部', topShort: '顶部' },
    'zh-TW': { group: '頁面工具', refresh: '重新整理', top: '返回頂部', topShort: '頂部' },
  };

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 600);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => {
    const tools = toolsRef.current;
    const content = document.querySelector('main');
    if (!tools || !content) return;

    const updateOverlap = () => {
      const toolsRect = tools.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();
      setOverContent(toolsRect.left < contentRect.right + 12);
    };

    updateOverlap();
    window.addEventListener('resize', updateOverlap);
    const observer = new ResizeObserver(updateOverlap);
    observer.observe(content);
    observer.observe(tools);
    return () => {
      window.removeEventListener('resize', updateOverlap);
      observer.disconnect();
    };
  }, []);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return <div ref={toolsRef} className={`page-tools ${visible ? 'visible' : ''} ${overContent ? 'over-content' : ''}`} role="group" aria-label={labels[locale].group} aria-hidden={!visible}>
    <button type="button" onClick={() => window.location.reload()} aria-label={labels[locale].refresh} title={labels[locale].refresh} tabIndex={visible ? 0 : -1}>
      <ArrowClockwise size={21} aria-hidden="true" />
      <span>{labels[locale].refresh}</span>
    </button>
    <button type="button" onClick={scrollToTop} aria-label={labels[locale].top} title={labels[locale].top} tabIndex={visible ? 0 : -1}>
      <ArrowUp size={21} aria-hidden="true" />
      <span>{labels[locale].topShort}</span>
    </button>
  </div>;
}

function Footer({locale}:{locale:Locale}) {
  return <footer className="orbit-footer">
    <span>© Codex Radar · {locale==='en'?'Unofficial · Account availability may vary.':locale==='zh-CN'?'非官方追踪 · 个人额度以账户显示为准':'非官方追蹤 · 個人額度以帳戶顯示為準'}</span>
    <span><a href="https://codex-resets.com/" target="_blank" rel="noreferrer">Codex Resets <ArrowUpRight size={13} /></a>
    <a href="https://github.com/kkdzx123-a11y/Codex-Radar" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={13}/></a></span>
  </footer>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><IconContext.Provider value={iconDefaults}><App /></IconContext.Provider></StrictMode>);
