const fs=require('node:fs');
const base='https://gambit-web-171225.azurewebsites.net';
function accounts(){
  try{
    const users=JSON.parse(fs.readFileSync(__dirname+'/.env.accounts.local','utf8').replace(/^\uFEFF/,'')).slice(0,2);
    if(users.length===2&&users.every(u=>u.username&&u.password)&&users[0].username.toLowerCase()!==users[1].username.toLowerCase())return users;
  }catch{}
  throw Error('Siapkan dua akun berbeda di .env.accounts.local.');
}
async function inspect(account,index){
  let cookie='';
  const label=index===0?'A':'B';
  async function request(path,data){
    const r=await fetch(base+'/api/'+path,{
      method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
      headers:{Origin:base,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},
      redirect:'manual',signal:AbortSignal.timeout(15000)
    });
    if(!r.ok)throw Error(label+' '+path+' HTTP '+r.status);
    if(path==='auth/login')cookie=r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
    return r.json();
  }
  const session=await request('auth/login',{identifier:account.username,password:account.password});
  if(!cookie)throw Error('Cookie sesi tidak tersedia.');
  try{
    const {user:u,habits}=await request('dashboard');
    if(u.username!==account.username||u.id!==session.user.id)throw Error('Periksa penulisan username akun '+label);
    const owned=u.inventory.includes('r_blue');
    console.log('Akun '+label+' | UID '+u.id+' | EXP '+u.exp+' | gems '+u.gems+' | shards '+u.shards+' | pity '+u.standard_pity+' | r_blue '+(owned?'ada':'belum ada'));
    const issues=[];
    if(index===0){
      if(u.exp!==60||habits.some(h=>h.is_completed))issues.push('TC-19/21 memerlukan 60 EXP dan belum ada quest selesai.');
      if(u.standard_pity!==19||u.gems+30<50)issues.push('TC-25 memerlukan pity 19 dan minimal 50 gems saat pull.');
      if(u.equipped_border)issues.push('TC-28 memerlukan slot border kosong.');
      if(owned||u.shards!==150)issues.push('TC-30 memerlukan 150 shards dan belum punya r_blue.');
    }else{
      if(u.gems>=50)issues.push('TC-26 memerlukan gems di bawah 50.');
      if(owned||u.shards!==50)issues.push('TC-30 memerlukan 50 shards dan belum punya r_blue.');
    }
    for(const issue of issues)console.log(label,issue);
    return issues.length===0;
  }finally{await request('auth/logout',{});}
}
async function main(){
  const [a,b]=accounts();
  const first=await inspect(a,0),second=await inspect(b,1);
  if(!first||!second)throw Error('Prasyarat belum lengkap. Lihat GAMBIT-K6.md.');
  console.log('Prasyarat awal terpenuhi. Jalankan npm run test:azure:16.');
}
if(require.main===module)main().catch(e=>{console.error(e.cause?.code||e.message);process.exitCode=1;});
module.exports={accounts,inspect};
