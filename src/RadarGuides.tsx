import copy from './radar-guides.json';
import { localeConfig, type Locale } from './i18n';
import { eventTitle } from './history-meta';
import { useLive } from './Orbit';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, Clock, Archive, Link, BookOpen } from './icons';
import './radar-guides.css';

export const topics = ['countdown', 'banked', 'alerts', 'sources'];
const icons = [Clock, Archive, Bell, Link];
const base = (locale:Locale) => locale === 'en' ? '/' : '/' + locale + '/';
export const guideUrl = (locale:Locale, index = -1) =>
  base(locale) + 'guides/' + (topics[index] ? topics[index] + '/' : '');
export const guideName = (locale:Locale) => copy[locale].label;
export function guideTitle(locale:Locale,index:number) {
  return (copy[locale].articles[index]?.[0] ?? guideName(locale)) + ' | Codex Radar';
}

function Latest({locale}:{locale:Locale}) {
  const {data,error} = useLive();
  const config = localeConfig[locale];
  const format = new Intl.DateTimeFormat(config.intl,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:config.timeZone});
  const t = copy[locale];
  const delayed = error || data?.monitor?.failed || !data?.monitor?.checkedAt ||
    Date.now() - Date.parse(data.monitor.checkedAt) > 240000;
  return <section className="bulletin">
    <div className="pane-title"><h2>{t.updates}</h2><a href={base(locale)+'history/'}>{t.archive}<ArrowRight size={16}/></a></div>
    {delayed && (data || error) && <p role="status">{locale==='en'?'Sync delayed':locale==='zh-CN'?'同步延迟':'同步延遲'}</p>}
    {data?.history.slice(0,3).map(item=><a className="dispatch" href={base(locale)+'history/#'+item.id} key={item.id}>
      <time dateTime={item.announcement.postedAt}>{format.format(new Date(item.announcement.postedAt))}</time>
      <strong>{eventTitle(item,locale)}</strong><span lang="en">{item.announcement.text.replace(/https:\/\/t\.co\/\S+/g,'')}</span><ArrowRight size={16}/>
    </a>)}
  </section>;
}

function Example({locale}:{locale:Locale}) {
  const t=copy[locale];
  return <div className="example">
    {t.examples.map((label,i)=><div key={label}>
      <time>{locale==='en'?'04':'12'}:{i?'09':'00'}</time>
      <span>{label}</span>
    </div>)}
    <small>2026.12.12 · {locale==='en'?'UTC':'UTC+8'}</small>
  </div>;
}

export function RadarGuides({locale,index}:{locale:Locale;index:number}) {
  const t=copy[locale];
  const articles=t.articles;
  const list=(start:number)=>articles.map(([title,summary],i)=>{
    if (i<start || i===index) return null;
    const Icon=icons[i];
    return <a className="guide-row" key={topics[i]} href={guideUrl(locale,i)}>
      <Icon size={23}/><div><strong>{title}</strong><p>{summary}</p></div><ArrowRight size={17}/>
    </a>;
  });
  if(index<0) return <main id="content" className="radar-guides">
    <h1>{t.label}</h1><p>{t.intro}</p>
    <div className="guide-split">
      <a href={guideUrl(locale,0)} className="glass lead-guide">
        <Example locale={locale}/>
        <h2>{articles[0][0]}</h2><p>{articles[0][1]}</p>
        <span>{t.open}<ArrowRight size={18}/></span>
      </a>
      <div className="guide-list">{list(1)}</div>
    </div>
    <Latest locale={locale}/>
  </main>;
  const [title,summary,...sections] = articles[index];
  const actions=[t.archive,t.archive,t.notify,t.home];
  const targets=['history/','history/','#push-reminder',''];
  return <main id="content" className="radar-guides">
    <a className="guide-back" href={guideUrl(locale)}><ArrowLeft size={18}/>{t.all}</a>
    <div className="read-split">
      <article className="glass">
        <h1>{title}</h1><p>{summary}</p>
        {sections.map((section,i)=>typeof section==='string'?null:<section key={section[0]}>
          <h2>{section[0]}</h2><p>{section[1]}</p>
          {index===0 && i===1 && <Example locale={locale}/>}
        </section>)}
        <a className="guide-action" href={base(locale)+targets[index]}>{actions[index]}<ArrowRight size={17}/></a>
      </article>
      <aside className="guide-list"><h2><BookOpen size={21}/>{t.more}</h2>{list(0)}
        <a className="guide-action" href="https://github.com/kkdzx123-a11y/Codex-Radar/issues" target="_blank" rel="noreferrer">GitHub Issues <ArrowUpRight size={15}/></a>
      </aside>
    </div>
  </main>;
}
