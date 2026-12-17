import http from 'k6/http';
import {check} from 'k6';
import {Gauge} from 'k6/metrics';

export const options={vus:1,iterations:1,maxRedirects:0};
const base='https://gambit-web-171225.azurewebsites.net';
const [a,b]=JSON.parse(__ENV.TEST_PLAYERS||'[]');
const names={
  '06':'Login dan cookie','08':'Password salah','16':'Data dashboard','17':'Tambah quest',
  '18':'Nama tidak valid','19':'Reward dan kenaikan level','21':'Penyelesaian ganda',
  '24':'Hapus quest','25':'Hard pity standar','26':'Gems kurang','28':'Pasang dan lepas border',
  '30':'Redeem berhasil dan shards kurang','32':'Data aktivitas','33':'Peringkat dan pencarian',
  '34':'Profil pemain lain','36':'Koneksi database'
};
const ids=Object.keys(names).sort();
const gauges=Object.fromEntries(ids.map(id=>[id,new Gauge('tc_'+id)]));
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
function req(path,data,status=200,method=data?'POST':'GET'){
  const r=http.request(method,base+'/api'+path,data?JSON.stringify(data):null,{
    headers:{Origin:base,'Content-Type':'application/json'},timeout:'10s',redirects:0,
    responseCallback:http.expectedStatuses(status)
  });
  if(!r.status)throw Error('NO_HTTP');
  if(r.status!==status){
    console.warn(method+' '+path+' HTTP '+r.status+', harapan '+status);
    throw Error('HTTP');
  }
  return r.json();
}
const dash=()=>req('/dashboard');
const login=u=>req('/auth/login',{identifier:u.username,password:u.password}).user;
const logout=()=>req('/auth/logout',{});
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
      const list=req('/habits',{name}).habits;
      const h=list.find(x=>x.name===name);
      id=h.id;
      return list.length===first.habits.length+1&&list[list.length-1].id===id&&h.streak===0&&!h.is_completed;
    });
    tc('18',()=>req('/habits',{name:'   '},400).error==='Habit name cannot be empty!'&&
      req('/habits',{name:'a'.repeat(256)},400).error.includes('255')&&dash().habits.length===first.habits.length+Number(!!id));
    if(id){
      const route='/habits/'+id;
      try{
        if(created&&before.exp===60&&!first.habits.some(h=>h.is_completed)){
          tc('19',()=>{
            done=req(route+'/complete',{});
            return done.rewardInfo.earnedExp===50&&done.rewardInfo.earnedGems===30&&done.user.gems===before.gems+30&&
              done.user.level===before.level+1&&done.user.exp===10&&done.habits.some(h=>h.id===id&&h.is_completed);
          });
          if(done)tc('21',()=>{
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
        tc('24',()=>!req(route,null,200,'DELETE').habits.some(h=>h.id===id)&&req(route,null,404,'DELETE').error==='Habit not found');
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
    if(before.shards===150&&!before.inventory.includes(item.itemId)){
      try{
        const redeemed=req('/shop/redeem',item);
        bought=redeemed.user.shards===50&&redeemed.user.inventory.includes(item.itemId);
      }catch{bought=false;}
      if(!bought)tc('30',()=>false);
    }
    if((bought||before.inventory.includes(item.itemId))&&!before.equipped_border)
      tc('28',()=>req('/gacha/equip',item).user.equipped_border===item.itemId&&req('/gacha/unequip',item).user.equipped_border===null);
    const current=dash().user;
    if(current.standard_pity===19&&current.gems>=50)tc('25',()=>{
      const r=req('/gacha/pull',pull),u=dash().user;
      return r.isTopTierPull&&r.pulledItem.rarity==='SSR'&&u.standard_pity===0&&u.gems===current.gems-50&&
        u.totalPulls===current.totalPulls+1&&u.inventory.includes(r.pulledItem.id)&&
        (!current.inventory.includes(r.pulledItem.id)||u.shards===current.shards+50);
    });
  }finally{logout();}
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
    return {id:'TC-'+id,name:names[id],status:v===1?'Lulus':v===0?'Gagal':v===-1?'Tanpa respons HTTP':'Belum diuji'};
  });
  return {stdout:JSON.stringify({base,rows,requests:data.metrics.http_reqs?.values.count||0})};
}
