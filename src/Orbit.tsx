import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { CurrentReset, HistoryRecord } from './main';
import { localeConfig, ui, type Locale } from './i18n';
import { journalCopy } from './journal-copy';
import { eventTitle, historyLabels } from './history-meta';
import { ArrowClockwise, ArrowRight, ArrowUpRight, CheckCircle, Clock, ClockCounterClockwise, Timer, Quotes } from './icons';

type Snapshot = {
  current:CurrentReset; history:HistoryRecord[];
  monitor?:{checkedAt?:string; failed:boolean; generatedAt?:string};
};
declare global { interface Window { __ORBIT__?:Snapshot } }

async function read<T,>(path:string,signal:AbortSignal):Promise<T> {
  const response = await fetch(path,{signal,cache:'no-store'});
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Feed unavailable');
  return response.json();
}

export function useLive(full=false) {
  const [data,setData] = useState<Snapshot|undefined>(()=>full ? window.__CRW_BOOTSTRAP__ : window.__ORBIT__ ?? window.__CRW_BOOTSTRAP__);
  const [error,setError] = useState(false);
  const [busy,setBusy] = useState(false);
  const request = useRef<AbortController|null>(null);
  const reload = useCallback(async()=>{
    if (request.current || document.hidden) return;
    const controller = new AbortController();
    request.current=controller;
    setBusy(true);
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
    try {
      let next:Snapshot;
      try {
        next=await read<Snapshot>('/api/status',signal);
      } catch {
        if (window.__ORBIT__) throw Error('Offline');
        const current=await read<CurrentReset>('/data/current.json',signal);
        next={current,history:[]};
      }
      if (full || !next.history.length) next.history=await read<HistoryRecord[]>('/data/history.json',signal);
      if (!controller.signal.aborted) {setData(next);setError(false)}
    } catch { if (!controller.signal.aborted) setError(true) }
    finally { if (request.current===controller) {request.current=null;setBusy(false)} }
  },[full]);
  useEffect(()=>{
    void reload();
    const timer=window.setInterval(reload,60000);
    document.addEventListener('visibilitychange',reload);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',reload);request.current?.abort();request.current=null};
  },[reload]);
  return {data,error,busy,reload};
}

function Dial({waiting}:{waiting:boolean}) {
  return <svg className="dial" viewBox="0 0 520 380" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rim" x1="0" y1="0" x2=".85" y2="1">
        <stop stopColor="#f0ffff"/><stop offset=".32" stopColor="#66fded"/><stop offset=".55" stopColor="#267da8" stopOpacity=".18"/><stop offset=".83" stopColor="#8cefff"/><stop offset="1" stopColor="#158284"/>
      </linearGradient>
      <radialGradient id="glass" cx=".3" cy=".04" r="1">
        <stop stopColor="#c3fff6" stopOpacity=".73"/><stop offset=".42" stopColor="#48e7cf" stopOpacity=".22"/><stop offset=".84" stopColor="#0e687a" stopOpacity=".35"/><stop offset="1" stopColor="#69fcec" stopOpacity=".55"/>
      </radialGradient>
      <linearGradient id="shine" x2=".6" y2="1"><stop stopColor="white" stopOpacity=".7"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
      <filter id="light" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <g transform="translate(260 190)">
      <g stroke="#98e5ff">
        <circle r="173" opacity=".15" strokeDasharray="2 6"/><circle r="152" opacity=".24"/>
        <circle r="130" opacity=".2"/><circle r="108" opacity=".38" strokeDasharray="1 4"/>
        {Array.from({length:120},(_,i)=><path key={i} transform={'rotate('+i*3+')'} opacity={i%5?'.42':'.9'} d={i%5?'M0 -144v5':'M0 -146v12'} strokeWidth={i%5?1:1.7}/>)}
      </g>
      <g className="orbit-spin">
        <path d="M-152 0a152 152 0 0 1 152-152M152 0A152 152 0 0 1 0 152" stroke="url(#rim)" strokeWidth="2"/>
        {[-57,123].map(angle=><g key={angle} transform={'rotate('+angle+') translate(0 -152)'}><circle r="10" fill="#59ffea" filter="url(#light)"/><circle r="4" fill="#e2fffd"/></g>)}
      </g>
      <circle r="94" fill="url(#glass)" stroke="url(#rim)" strokeWidth="2"/>
      <circle r="87" stroke="url(#rim)" opacity=".5"/>
      <path d="M-84 -20A86 86 0 0 1 76 -40Q-4 -74 -84 -20" fill="url(#shine)" opacity=".66"/>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d={waiting?'M0 -44a44 44 0 1 1-.01 0M0 -25v26l18 10':'M-38 1l26 26 51-55'} stroke="#21ffcf" strokeWidth={waiting?9:15} filter="url(#light)"/>
        <path d={waiting?'M0 -44a44 44 0 1 1-.01 0M0 -25v26l18 10':'M-38 1l26 26 51-55'} stroke="#d6fffb" strokeWidth={waiting?7:13}/>
      </g>
    </g>
  </svg>
}

const labels={
  'zh-CN':['额度已重置','全局重置预告','储备额度已发放','储备重置预告','预告时间已到，等待确认','下一次重置','暂无预告','时间待公布','北京时间','确认时间','预计时间','最新原帖','自动同步中','同步延迟','上次检查','离线快照','刷新数据','前往 X 查看','更新失败，点击重试','原帖发布时间','倒计时结束后仍需等待确认。'],
  'zh-TW':['額度已重置','全域重置預告','儲備額度已發放','儲備重置預告','預告時間已到，等待確認','下一次重置','暫無預告','時間待公布','台北時間','確認時間','預計時間','最新原文','自動同步中','同步延遲','上次檢查','離線快照','重新整理','前往 X 查看','更新失敗，點擊重試','發文時間','倒數結束後仍需等待確認。'],
  en:['Limits reset','Reset announced','Banked reset issued','Banked reset announced','Awaiting confirmation','Next reset','No announcement yet','Time pending','UTC','Confirmed','Expected','Latest post','Auto-sync on','Sync delayed','Last check','Saved snapshot','Refresh data','View on X','Update failed. Try again','Posted','Countdown expiry does not confirm a reset.']
};

function clock(secs:number) {
  return [Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60].map(n=>String(n).padStart(2,'0')).join(':');
}

export function Orbit({locale,reminder}:{locale:Locale;reminder:ReactNode}) {
  const {data,error,busy,reload}=useLive();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const tick=()=>{if(!document.hidden)setNow(Date.now())};
    const timer=setInterval(tick,1000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
  },[]);
  const t=labels[locale],copy=ui[locale],j=journalCopy[locale];
  if (!data?.current.announcement) return <main id="content" className="loading">{error?<button onClick={reload}>{t[18]}</button>:copy.loadingHistory}</main>;
  const {current,history,monitor}=data;
  const post=data.current.announcement;
  const bank=current.kind==='banked_reset';
  const plan=current.status!=='confirmed';
  const seconds=current.resetAt ? Math.ceil((Date.parse(current.resetAt)-now)/1000) : null;
  const expired=seconds!==null && seconds<=0;
  const stamp=monitor?.checkedAt;
  const stale=error || monitor?.failed || (stamp && now-Date.parse(stamp)>4*60000);
  const title=expired?t[4]:t[(bank?2:0)+(plan?1:0)];
  const config=localeConfig[locale];
  function format(value:string, mode:'full'|'short'|'time') {
    return new Intl.DateTimeFormat(config.intl,{timeZone:config.timeZone,hourCycle:'h23',
      year:mode==='full'?'numeric':undefined,month:mode==='time'?undefined:'2-digit',day:mode==='time'?undefined:'2-digit',
      hour:'2-digit',minute:'2-digit',second:mode==='time'?'2-digit':undefined}).format(new Date(value));
  }
  const historyUrl=(locale==='en'?'':'/'+locale)+'/history/';
  return <main id="content" className="orbit">
    <div className="statusbar">
      <div className={'health '+(stale?'warn':stamp?'ok':'')} role="status"><i/>{stale?t[13]:stamp?t[12]:t[15]}</div>
      <span>{stamp?t[14]+' '+format(stamp,'time'):format(current.updatedAt,'short')}</span>
      <button onClick={reload} disabled={busy} aria-label={t[16]} title={t[16]}><ArrowClockwise size={17}/></button>
    </div>
    <section className="hero glass">
      <Dial waiting={plan}/>
      <div className="event">
        <h1 aria-live="polite">{title}</h1>
        <p className="when"><Clock size={19}/>{current.resetAt?t[10]:plan?t[19]:t[9]}<time>{format(current.resetAt??post.postedAt,'full')}</time><span>{t[8]}</span></p>
        <div className="next"><Timer size={19}/>{t[5]}<b role="timer">{!plan?t[6]:seconds===null?t[7]:expired?t[4]:clock(seconds)}</b></div>
        {reminder}
      </div>
    </section>
    <div className="pair">
      <section className="glass source">
        <div className="pane-title"><h2><Quotes weight="fill" size={22}/>{t[11]}</h2><a target="_blank" href={post.url} rel="noreferrer">{t[17]} <ArrowUpRight size={16}/></a></div>
        <div className="byline"><strong>Tibo</strong><CheckCircle weight="fill" size={17}/><span>@thsottiaux</span><time>{format(post.postedAt,'short')}</time></div>
        <blockquote lang="en">{post.text.replace(/(\s+https:\/\/t\.co\/\w+)+$/,'')}</blockquote>
        {locale!=='en' && post.translation && <p>{locale==='zh-TW' && post.url.endsWith('2131602423676641488')?'GPT-6.3 Astra 發表日快樂。重置已落地。':post.translation}</p>}
        <small>{plan?t[20]:j.confirmation}</small>
      </section>
      <section className="glass recent">
        <div className="pane-title"><h2><ClockCounterClockwise size={22}/>{j.recent}</h2><a href={historyUrl}>{j.all}<ArrowRight size={16}/></a></div>
        {history.slice(0,4).map(r=><a className="entry" key={r.id} href={historyUrl+'#'+r.id}>
          <time>{format(r.announcement.postedAt,'short')}</time><strong>{r.eventType==='announcement'?historyLabels[locale][r.resetType]:eventTitle(r,locale)}</strong>
          <span className={r.eventType==='announcement'?'plan':''}>{r.eventType==='announcement'?j.announced:r.outcome==='as_announced'?j.completed:copy.outcome[r.outcome]}</span></a>)}
      </section>
    </div>
  </main>;
}
