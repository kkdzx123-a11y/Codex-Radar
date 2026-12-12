import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, merge, notice } from '../server/feed.mjs';
import { validateMessage } from '../functions/_lib/push.js';

const now = Date.parse('2026-12-12T05:00:00Z');
function post(id,announced_at) {
  return {id,announced_at,reset_type:'regular',source:{author:'thsottiaux',type:'x_post',url:'https://x.com/thsottiaux/status/'+id},text:'test'};
}
const old=post('2128395632465576043','2026-12-03T07:47:17Z');
const done=post('2131602423676641488','2026-12-12T04:09:55Z');
const plan={...post('2131494304573215049','2026-12-11T21:00:18Z'),status:'scheduled',scheduled_for:'2026-12-12T04:00:00Z'};
const snapshot=(latest_reset=old,scheduled_reset=null)=>({meta:{generated_at:new Date(now).toISOString()},data:{latest_reset,scheduled_reset,active_watch:plan}});
const first={history:[]};
const apply=(state,...args)=>merge(state,decode(snapshot(...args),now));

test('initial import never notifies, ignores forecast',()=>{
  const {state,fresh}=apply(first);
  assert.equal(fresh.length,0);
  assert.equal(state.current.resetAt,null);
  assert.equal(state.current.announcement.url,old.source.url);
});
test('past deadline remains unconfirmed and only explicit completion supersedes it',()=>{
  const {state}=apply(first,old,plan);
  assert.equal(state.current.status,'estimated');
  assert.equal(state.history[0].outcome,'unverified');
  assert.equal(apply(state,done,plan).state.current.kind,'reset_confirmed');
});
test('announcement without deadline never invents a time',()=>{
  assert.equal(apply(first,old,{...plan,scheduled_for:null}).state.current.status,'monitoring');
});
test('banked event, dedupe, localized message, no rollback',()=>{
  const bank={...done,reset_type:'banked'};
  const {state,fresh}=apply({history:[],checkedAt:'2026-12-12T04:09:00Z'},bank);
  assert.equal(state.current.kind,'banked_reset');
  assert.equal(fresh.length,1);
  assert.equal(apply(state,bank).fresh.length,0);
  assert.equal(apply(state,bank).state.history.length,1);
  assert.equal(validateMessage(notice(fresh[0])).messages['zh-CN'].path,'/zh-CN/');
  assert.throws(()=>apply(state,old));
});
test('refuse wrong URLs, authors, timestamps, stale feeds or invalid payload',()=>{
  for (const item of [{...done,source:{...done.source,url:'https://example.com'}},{...done,source:{...done.source,author:'Other'}},{...done,announced_at:old.announced_at},null])
    assert.throws(()=>apply(first,item));
  assert.throws(()=>decode(snapshot(),now+3600000));
  assert.throws(()=>decode({},now));
});
