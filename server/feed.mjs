export const endpoint = 'https://codex-resets.com/api/v1/status';
const base = 'https://x.com/thsottiaux/status/';
const minute = 60000;

function timestamp(value) {
  if (typeof value !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) {
    throw Error('invalid timestamp');
  }
  return new Date(value).toISOString();
}

export function record(post, scheduled, at) {
  const {id, source, reset_type, text} = post;
  if (!/^\d{18,20}$/.test(id) || typeof id !== 'string' ||
    source?.type !== 'x_post' || source.author !== 'thsottiaux' || source.url !== base + id ||
    !['regular','banked'].includes(reset_type) || typeof text !== 'string' || !text.trim() ||
    (scheduled && post.status !== 'scheduled')) throw Error('unsupported source');
  const postedAt = timestamp(post.announced_at);
  const snowflakeTime = Number(BigInt(id) >> 22n) + 1288834974657;
  if (Math.abs(snowflakeTime - Date.parse(postedAt)) > 2000 || Date.parse(postedAt) > Date.parse(at) + minute)
    throw Error('post time mismatch');
  const target = scheduled && post.scheduled_for !== null ? timestamp(post.scheduled_for) : null;
  if (target && target < postedAt) throw Error('invalid deadline');
  const banked = reset_type === 'banked';
  return {
    id: (scheduled ? 'plan-' : 'done-') + id,
    targetAt: target ?? postedAt,
    precision: scheduled ? 'estimated' : 'confirmed',
    originalTimezone: 'UTC (X timestamp)',
    originalTimeText: target ?? postedAt,
    announcement: {source:'Tibo (@thsottiaux) / X', text:text.trim().slice(0,1500), url:source.url, postedAt},
    outcome: scheduled ? 'unverified' : 'as_announced',
    note: scheduled ? 'Public announcement. Awaiting confirmation.' : 'Confirmation post time. Account availability may vary.',
    recordedAt:at, eventType:scheduled ? 'announcement' : banked ? 'banked' : 'reset',
    resetType:banked ? 'banked' : 'reset', timeBasis:scheduled ? target ? 'scheduled' : 'announcement' : 'confirmation'
  };
}

export function decode(response, now = Date.now()) {
  const generated = Date.parse(timestamp(response?.meta?.generated_at));
  if (generated > now + minute || now - generated > 15 * minute) throw Error('stale source');
  const {latest_reset, scheduled_reset} = response.data;
  const checkedAt = new Date(now).toISOString();
  const latest = record(latest_reset, false, checkedAt);
  const plan = scheduled_reset === null ? null : record(scheduled_reset, true, checkedAt);
  // active_watch is a forecast. Never treat a prediction or an expired deadline as proof.
  return {latest, plan: plan && plan.announcement.postedAt > latest.announcement.postedAt ? plan : null,
    checkedAt, generatedAt:new Date(generated).toISOString()};
}

export async function readFeed() {
  const response = await fetch(endpoint, {headers:{accept:'application/json'}, redirect:'manual', signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('upstream HTTP ' + response.status);
  return decode(await response.json());
}

export function asCurrent(event) {
  const scheduled = event.eventType === 'announcement';
  return {
    kind:event.resetType === 'banked' ? 'banked_reset' : scheduled ? 'reset' : 'reset_confirmed',
    status:scheduled ? event.timeBasis === 'scheduled' ? 'estimated' : 'monitoring' : 'confirmed',
    resetAt:event.timeBasis === 'scheduled' ? event.targetAt : null, sourceTimezone:'UTC',
    originalTimeText:event.originalTimeText, announcement:event.announcement, updatedAt:event.recordedAt,
    note:event.note
  };
}

export function merge(old, feed) {
  if (old.generatedAt && old.generatedAt > feed.generatedAt) throw Error('out-of-order snapshot');
  if (old.latest && old.latest.announcement.postedAt > feed.latest.announcement.postedAt) throw Error('source rollback');
  const items = [feed.plan, feed.latest].filter(Boolean);
  const history = [...old.history];
  const fresh = [];
  for (const event of items) {
    const i = history.findIndex(x => x.id === event.id);
    if (i < 0) {
      history.unshift(event);
      if (old.checkedAt && event.announcement.postedAt > (old.latest?.announcement.postedAt ?? old.checkedAt) &&
          Date.parse(feed.checkedAt)-Date.parse(event.announcement.postedAt) < 86400000) fresh.push(event);
    } else if (history[i].targetAt === event.targetAt && history[i].announcement.text === event.announcement.text &&
        history[i].resetType === event.resetType && history[i].timeBasis === event.timeBasis) {
      Object.assign(event, history[i]);
    } else history[i] = event;
  }
  history.sort((a,b) => Date.parse(b.announcement.postedAt) - Date.parse(a.announcement.postedAt));
  return {state:{...feed, history:history.slice(0,500), current:asCurrent(feed.plan ?? feed.latest)}, fresh};
}

export function notice(event) {
  const bank = event.resetType === 'banked';
  const plan = event.eventType === 'announcement';
  const messages = {};
  for (const [locale, title, text, untimed, confirmed] of [
    ['en',bank?'Banked reset':'Codex reset','Expected by','Time pending','Confirmation posted'],
    ['zh-CN',bank?'储备重置':'Codex 额度重置','预计时间','时间待公布','已发帖确认'],
    ['zh-TW',bank?'儲備重置':'Codex 額度重置','預計時間','時間待公布','已發文確認']
  ]) {
    const date = new Intl.DateTimeFormat(locale,{timeZone:locale==='en'?'UTC':'Asia/Shanghai',hourCycle:'h23',
      month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(new Date(event.targetAt));
    messages[locale]={title,body:plan && event.timeBasis==='announcement'?untimed:(plan?text:confirmed)+' · '+date,
      path:locale==='en'?'/':'/'+locale+'/'};
  }
  return {eventId:event.id,messages};
}
