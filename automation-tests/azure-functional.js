import http from 'k6/http';
import {check} from 'k6';
import {Gauge} from 'k6/metrics';

export const options={vus:1,iterations:1,maxRedirects:0};
const base='https://gambit-web-171225.azurewebsites.net';
const [a,b]=JSON.parse(__ENV.TEST_PLAYERS||'[]');
const standard=__ENV.CASE_COUNT==='12';
const names={
  '06':'Login dan cookie','08':'Password salah','16':'Data dashboard','17':'Tambah quest',
  '18':'Nama tidak valid','19':'Reward dan kenaikan level','21':'Penyelesaian ganda',
  '24':'Hapus quest','25':'Hard pity standar','26':'Gems kurang','28':'Pasang dan lepas border',
  '30':'Redeem berhasil dan shards kurang','32':'Data aktivitas','33':'Peringkat dan pencarian',
  '34':'Profil pemain lain','36':'Koneksi database'
};
if(standard){
  names['19']='Selesaikan quest dan periksa reward sesuai tier';
  names['25']='Gacha standar, biaya 50 gems dan item atau shards';
}
const ids=Object.keys(names).filter(id=>!standard||!['21','26','28','30'].includes(id)).sort();
const gauges=Object.fromEntries(ids.map(id=>[id,new Gauge('tc_'+id)]));
// Each transaction is measured once, on account A. Never time a validation GET
// or an expected error as the successful operation.
const transactions=[
  ['login','Login','06'],['create','Tambah quest','17'],
  ['complete','Selesaikan quest','19'],['delete','Hapus quest','24'],
  ['pull','Gacha standar','25'],['logout','Logout',null]
];
const txMetrics=Object.fromEntries(transactions.map(([key])=>[key,{
  http:new Gauge('tx_http_'+key),ms:new Gauge('tx_ms_'+key),wait:new Gauge('tx_wait_'+key)
}]));
const logoutValid=new Gauge('tx_logout_valid');
function tc(id,test){
  let ok=false;
  try{ok=!!test();}catch(e){
    if(e.message==='NO_HTTP'){gauges[id].add(-1);throw e;}
    console.warn('TC-'+id+' gagal memeriksa respons');
  }
  gauges[id].add(ok?1:0);
  check(ok,{['TC-'+id]:v=>v});
  return ok;
}
function req(path,data,status=200,method=data?'POST':'GET',operation){
  const r=http.request(method,base+'/api'+path,data?JSON.stringify(data):null,{
    headers:{Origin:base,'Content-Type':'application/json'},timeout:'10s',redirects:0,
    responseCallback:http.expectedStatuses(status)
  });
  if(operation){
    const metric=txMetrics[operation];
    metric.http.add(r.status);
    if(r.status){
      metric.ms.add(r.timings.duration);
      metric.wait.add(r.timings.waiting);
    }
  }
  if(!r.status)throw Error('NO_HTTP');
  if(r.status!==status){
    console.warn(method+' '+path+' HTTP '+r.status+', harapan '+status);
    throw Error('HTTP');
  }
  return r.json();
}
const dash=()=>req('/dashboard');
const login=u=>req('/auth/login',{identifier:u.username,password:u.password},200,'POST',u===a?'login':null).user;
function logout(measure=false){
  const body=req('/auth/logout',{},200,'POST',measure?'logout':null);
  if(measure){
    const cookies=http.cookieJar().cookiesForURL(base+'/');
    logoutValid.add(body.message&&!cookies.gambit_access_token&&!cookies.gambit_refresh_token?1:0);
  }
}
const pull={bannerType:'standard'},item={itemId:'r_blue'};
export default function(){
  if(!tc('36',()=>req('/health/db').status==='connected'))return;
  if(!a||!b)throw Error('Dua akun uji diperlukan');
  if(!tc('08',()=>req('/auth/login',{identifier:a.username,password:'invalid-'+__ENV.RUN_TAG},400)
    .error==='Email/Username atau Password salah.'&&!http.cookieJar().cookiesForURL(base+'/').gambit_access_token))return;
  if(!tc('06',()=>{
    const u=login(a),cookies=http.cookieJar().cookiesForURL(base+'/');
    return u.username===a.username&&cookies.gambit_access_token&&cookies.gambit_refresh_token&&!('password_hash' in u);
  }))return;
  let first,bought=false,other;
  try{
    if(!tc('16',()=>{
      first=dash();
      return first.user.username===a.username&&Array.isArray(first.habits)&&first.habits.every(h=>typeof h.name==='string'&&typeof h.is_completed==='boolean');
    }))return;
    const name='Membaca '+__ENV.RUN_TAG;
    let id,done;
    const before=first.user;
    const created=tc('17',()=>{
      const list=req('/habits',{name},200,'POST','create').habits;
      const h=list.find(x=>x.name===name);
      id=h.id;
      return list.length===first.habits.length+1&&list[list.length-1].id===id&&h.streak===0&&!h.is_completed;
    });
    tc('18',()=>req('/habits',{name:'   '},400).error==='Habit name cannot be empty!'&&
      req('/habits',{name:'a'.repeat(256)},400).error.includes('255')&&dash().habits.length===first.habits.length+Number(!!id));
    if(id){
      const route='/habits/'+id;
      try{
        const completed=first.habits.filter(h=>h.is_completed).length;
        if(created&&(standard||(before.exp===60&&completed===0))){
          tc('19',()=>{
            done=req(route+'/complete',{},200,'POST','complete');
            const [xp,gems]=completed>=10?[5,3]:completed>=5?[25,15]:[50,30];
            const total=before.exp+xp;
            return done.rewardInfo.earnedExp===xp&&done.rewardInfo.earnedGems===gems&&done.user.gems===before.gems+gems&&
              done.user.level===before.level+Math.floor(total/100)&&done.user.exp===total%100&&
              done.habits.some(h=>h.id===id&&h.is_completed);
          });
          if(!standard&&done)tc('21',()=>{
            const duplicate=req(route+'/complete',{},400),u=dash().user;
            return duplicate.error.includes('already completed')&&u.gems===done.user.gems&&u.exp===done.user.exp&&
              u.totalQuestsCompleted===before.totalQuestsCompleted+1;
          });
        }
        tc('32',()=>{
          const history=req('/activity-history');
          return Array.isArray(history)&&history.every(x=>x.count>=0&&x.level>=0)&&(!done||history.some(x=>x.count>=1));
        });
      }finally{
        tc('24',()=>!req(route,null,200,'DELETE','delete').habits.some(h=>h.id===id)&&req(route,null,404,'DELETE').error==='Habit not found');
      }
    }
    tc('33',()=>['level','streak'].every(type=>{
      const path='/leaderboard/'+type+'?limit=10&page=1';
      const page=req(path),filtered=req(path+'&search='+encodeURIComponent(a.username));
      const field=type==='level'?'level':'max_streak';
      return page.myRank>0&&page.leaderboard.length>0&&page.hasNextPage===(page.total>10)&&
        page.leaderboard.every((x,i,list)=>!i||list[i-1][field]>=x[field])&&filtered.leaderboard.length>0&&
        filtered.leaderboard.every(x=>x.username.toLowerCase().includes(a.username.toLowerCase()));
    }));
    const found=req('/leaderboard/level?search='+encodeURIComponent(b.username)).leaderboard.find(x=>x.username===b.username);
    if(found)tc('34',()=>{
      const p=req('/players/'+found.id+'/profile').player;
      return p.username===b.username&&!('password_hash' in p)&&!('email' in p)&&req('/players/abc/profile',null,400).error&&req('/players/2147483647/profile',null,404).error;
    });
    if(!standard&&before.shards===150&&!before.inventory.includes(item.itemId)){
      try{
        const redeemed=req('/shop/redeem',item);
        bought=redeemed.user.shards===50&&redeemed.user.inventory.includes(item.itemId);
      }catch{bought=false;}
      if(!bought)tc('30',()=>false);
    }
    if(!standard&&(bought||before.inventory.includes(item.itemId))&&!before.equipped_border)
      tc('28',()=>req('/gacha/equip',item).user.equipped_border===item.itemId&&req('/gacha/unequip',item).user.equipped_border===null);
    const current=dash().user;
    if((standard||current.standard_pity===19)&&current.gems>=50)tc('25',()=>{
      const r=req('/gacha/pull',pull,200,'POST','pull'),u=dash().user;
      const {id,rarity}=r.pulledItem;
      const duplicate=current.inventory.includes(id);
      const shards={R:5,SR:15,SSR:50}[rarity];
      const top=rarity==='SSR';
      return !!id&&Number.isInteger(shards)&&r.isTopTierPull===top&&
        (current.standard_pity<19||top)&&u.standard_pity===(top?0:current.standard_pity+1)&&
        u.gems===current.gems-50&&u.totalPulls===current.totalPulls+1&&u.inventory.includes(id)&&
        r.isDuplicate===duplicate&&u.shards===current.shards+(duplicate?shards:0);
    });
  }finally{logout(true);}
  if(standard)return;
  try{
    if(login(b).username!==b.username)throw Error('Akun kedua tidak sesuai');
    other=dash().user;
    if(other.gems<50)tc('26',()=>{
      const r=req('/gacha/pull',pull,400),u=dash().user;
      return r.error.includes('Not enough gems')&&u.gems===other.gems&&u.totalPulls===other.totalPulls;
    });
    if(bought&&other.shards===50&&!other.inventory.includes(item.itemId))
      tc('30',()=>req('/shop/redeem',item,400).error.includes('Shards tidak cukup')&&dash().user.shards===50);
  }finally{logout();}
}
export function handleSummary(data){
  const rows=ids.map(id=>{
    const v=data.metrics['tc_'+id]?.values.value;
    const suffix=standard&&['19','25'].includes(id)?'A':'';
    return {id:'TC-'+id+suffix,name:names[id],status:v===1?'Lulus':v===0?'Gagal':v===-1?'Tanpa respons HTTP':'Belum diuji'};
  });
  const value=key=>data.metrics[key]?.values.value??null;
  const timings=transactions.map(([key,name,id])=>{
    const related=id?rows[ids.indexOf(id)]:null;
    const http=value('tx_http_'+key);
    const status=http===null?'Belum diuji':http===0?'Tanpa respons HTTP':http!==200?'Gagal':
      related?related.status:value('tx_logout_valid')===1?'Lulus':'Gagal';
    return {key,name,reference:related?.id||'Pendukung',http,status,
      durationMs:value('tx_ms_'+key),waitingMs:value('tx_wait_'+key)};
  });
  return {stdout:JSON.stringify({base,rows,timings,requests:data.metrics.http_reqs?.values.count||0})};
}
