import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const vus = Number(__ENV.STAGE_VUS);
const concurrent = __ENV.PROFILE==='concurrent';
const caps=JSON.parse(open('./azure-load.json'));
const rounds = concurrent ? 5 : 1;
const cap=concurrent?null:caps[vus];
if (concurrent ? ![1,2,3,4,5,6,7].includes(vus) :
    !Number.isInteger(cap)||cap<1||cap>10) throw Error('Tahap tidak valid');
const base = 'https://gambit-web-171225.azurewebsites.net';
const user = JSON.parse(__ENV.TEST_PLAYER);
const routes = [
  ['dashboard','/api/dashboard', b=>b.user.username===user.username && Array.isArray(b.habits)],
  ['activity','/api/activity-history', Array.isArray],
  ['rank','/api/leaderboard/level?page=1&limit=10',b=>b.myRank>0 && b.leaderboard.length>0],
  ['streak','/api/leaderboard/streak?page=1&limit=10',b=>b.myRank>0&&b.leaderboard.length>0],
  ['profile',null,b=>b.player.id===profileId&&!('email' in b.player)],
  ['shop','/api/shop/items',b=>Array.isArray(b.items)&&Number.isInteger(b.shards)],
  ['banner','/api/banner/limited-status',b=>b.isActive===false?b.currentBanner===null:b.isActive===true&&b.currentBanner.timeRemaining>0]
];
let profileId;
const times = routes.map(([name])=>new Trend('ms_'+name,true));
const latency = new Trend('read_ms',true);
const reads = new Counter('reads');
const valid = new Counter('valid_reads');
const failures = new Counter('failed_step');
export const options = {
  ...(concurrent?{}:{rps:cap}), maxRedirects:0, summaryTrendStats:['avg','med','p(90)','p(95)','p(99)','max'],
  scenarios:{visits:{executor:'per-vu-iterations', vus, iterations:rounds, maxDuration:vus===800?'12m':'6m', gracefulStop:'0s'}}
};
function request(name,path,validate,payload,status=200,index=-1){
  const r=http.request(payload?'POST':'GET',base+path,payload?JSON.stringify(payload):null,{
    redirects:0,tags:{name},
    headers:payload?{'Content-Type':'application/json',Origin:base}:{}
  });
  let ok=false,body;
  try { ok=r.status===status && Boolean(validate(body=r.json())); } catch {}
  check(r,{[name]:()=>ok});
  if(index>=0){
    reads.add(1);
    valid.add(ok?1:0);
    if(r.status){times[index].add(r.timings.duration); latency.add(r.timings.duration);}
  }
  if(!ok){
    failures.add(1,{step:name});
    exec.test.abort(name+' gagal, HTTP '+r.status);
  }
  return body;
}
export function setup(){
  request('db_awal','/api/health/db',b=>b.status==='connected');
  let session;
  if(__ENV.NEW_USER==='yes'){
    session=request('register','/api/auth/register',b=>b.user.username===user.username,user,201);
  }else{
    session=request('login','/api/auth/login',b=>b.user.username===user.username,
      {identifier:user.username,password:user.password});
  }
  const jar=http.cookieJar().cookiesForURL(base+'/');
  if(!jar.gambit_access_token || !jar.gambit_refresh_token) exec.test.abort('Cookie sesi tidak lengkap');
  return {jar,id:session.user.id};
}
function restore(jar){
  for(const key of Object.keys(jar))http.cookieJar().set(base+'/',key,jar[key][0],{path:'/'});
}
export default function({jar,id}){
  profileId=id;
  restore(jar);
  for(let i=0;i<routes.length;i++){
    const [name,path,validate]=routes[i];
    request(name,path||'/api/players/'+profileId+'/profile',validate,null,200,i);
  }
}
export function teardown(data){
  if(!data)return;
  const {jar}=data;
  restore(jar);
  request('logout','/api/auth/logout',b=>!!b.message,{});
  request('db_akhir','/api/health/db',b=>b.status==='connected');
}
export function handleSummary(d){
  const get=k=>d.metrics[k]?.values||{};
  return {stdout:JSON.stringify({base,vus,rounds,rpsCap:cap,featureCount:routes.length,seconds:d.state.testRunDurationMs/1000,
    visits:get('iterations').count||0,requests:get('http_reqs').count||0,
    reads:get('reads').count||0,valid:get('valid_reads').count||0,
    failures:get('failed_step').count||0,httpErrors:get('http_req_failed').passes||0,
    latency:get('read_ms'),routes:Object.fromEntries(routes.map(([k])=>[k,get('ms_'+k)]))})};
}
