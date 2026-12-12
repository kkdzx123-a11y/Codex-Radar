import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync, readFileSync, readdirSync} from 'node:fs';
import {extname, join} from 'node:path';
import {asCurrent, merge, notice, readFeed} from './feed.mjs';
import {onRequestPost as subscribe} from '../functions/api/push/subscribe.js';
import {onRequestPost as unsubscribe} from '../functions/api/push/unsubscribe.js';
import {deliverOne} from '../functions/api/push/send.js';
import {json} from '../functions/_lib/push.js';
import archive from '../public/data/history.json' with {type:'json'};

const port = Number(process.env.PORT || 3000);
const origin = new URL(process.env.PUBLIC_ORIGIN || 'http://localhost:'+port).origin;
mkdirSync('.local',{recursive:true,mode:0o700});
const db = new DatabaseSync('.local/radar.sqlite');
db.exec(readFileSync('migrations/0001_push.sql','utf8'));
db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
const get = key => JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? 'null');
const save = (key,value) => db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run(key,JSON.stringify(value));

function prepare(sql,args=[]) {
  const statement = db.prepare(sql);
  return {
    bind: (...values) => prepare(sql,values),
    first: () => statement.get(...args),
    all: () => ({results:statement.all(...args)}),
    run: () => ({meta:statement.run(...args)})
  };
}

if (!get('keys')) {
  const pair = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk = await crypto.subtle.exportKey('jwk',pair.privateKey);
  const pub = await crypto.subtle.exportKey('raw',pair.publicKey);
  save('keys',{VAPID_PUBLIC_KEY:Buffer.from(pub).toString('base64url'),VAPID_PRIVATE_KEY:jwk.d});
}
const env = {PUSH_DB:{prepare},...get('keys'),VAPID_SUBJECT:origin};
let state = get('snapshot') ?? {latest:archive[0],current:asCurrent(archive[0]),history:archive.slice(0,2)};
async function refresh() {
  const attempt = new Date().toISOString();
  try {
    const next = merge(state,await readFeed());
    db.exec('BEGIN IMMEDIATE');
    try {
      save('snapshot',{...next.state,attempt});
      for (const item of next.fresh) {
        const payload = notice(item);
        const result = db.prepare('INSERT OR IGNORE INTO push_events VALUES(?,?,?)').run(item.id,JSON.stringify(payload),attempt);
        if (result.changes) db.prepare(
          "INSERT INTO push_deliveries SELECT ?,endpoint_hash,'pending',NULL,? FROM subscriptions WHERE active=1 AND created_at<=?"
        ).run(item.id,attempt,item.announcement.postedAt);
      }
      db.exec('COMMIT');
      state = {...next.state,attempt};
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    state = {...state,attempt,failed:true};
    console.warn('Keeping last snapshot:',error.message);
  }
}

let sending = false;
async function sendPending() {
  if (sending) return;
  sending = true;
  try {
    for(let i=0;i<20;i++) {
      const next = db.prepare(`SELECT e.payload_json FROM push_deliveries d JOIN push_events e USING(event_id)
        JOIN subscriptions s USING(endpoint_hash) WHERE d.status='pending' AND s.active=1 ORDER BY e.created_at LIMIT 1`).get();
      if (!next || !(await deliverOne(env,JSON.parse(next.payload_json))).ok) break;
    }
  } finally { sending=false; }
}

const assets = new Map();
for(const entry of readdirSync('dist',{recursive:true,withFileTypes:true})) {
  if(!entry.isFile()) continue;
  const file = join(entry.parentPath,entry.name);
  assets.set(file.slice(4).replaceAll('\\','/'),file);
}
const types = {'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json'};
async function route(req) {
  const url = new URL(req.url,origin);
  const path = url.pathname;
  if (req.method==='POST') {
    if(req.headers.origin!==origin) return json({error:'Origin not allowed'},403);
    const handler = path==='/api/push/subscribe' ? subscribe : path==='/api/push/unsubscribe' ? unsubscribe : null;
    if (!handler) return json({},404);
    let size=0;
    const chunks=[];
    for await (const chunk of req) {
      size+=chunk.length;
      if(size>8192) return json({},413);
      chunks.push(chunk);
    }
    const request = new Request(origin+path,{method:'POST',headers:{origin},body:Buffer.concat(chunks)});
    return handler({request,env});
  }
  if (!['GET','HEAD'].includes(req.method)) return json({},405);
  const {current,latest,history,checkedAt,attempt,generatedAt,failed} = state;
  const monitor = {checkedAt,attempt,generatedAt,failed:Boolean(failed)};
  if(path==='/api/push/config') return json({publicKey:env.VAPID_PUBLIC_KEY});
  if(path==='/data/current.json') return json({...current,monitor});
  if(path==='/api/status'||path==='/data/history.json') {
    const known = new Set(history.map(x=>x.id));
    const all = [...history,...archive.filter(x=>!known.has(x.id))];
    return json(path==='/api/status'?{current,latest,monitor,history:all.slice(0,6)}:all);
  }
  const file = assets.get(path.endsWith('/') ? path+'index.html' : path);
  if (!file && assets.has(path+'/index.html')) return Response.redirect(new URL(path+'/',origin),302);
  const guide = path.match(/^\/(zh-CN\/|zh-TW\/)?guides\//);
  if (!file && guide) return Response.redirect(new URL('/'+(guide[1] ?? '')+'guides/',origin),302);
  if(!file) return json({},404);
  return new Response(readFileSync(file),{headers:{'content-type':types[extname(file)]||'application/octet-stream'}});
}

await refresh();
setInterval(async()=>{
  await refresh();
  sendPending().catch(()=>console.warn('Delivery error'));
},60000);
createServer(async(req,res)=>{
  try {
    const response=await route(req);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {res.writeHead(500);res.end()}
}).listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Codex Radar:',origin+'/zh-CN/'));
