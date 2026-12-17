const fs=require('node:fs');
const path=require('node:path');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {spawn}=require('node:child_process');
process.chdir(__dirname);
const concurrent=process.argv.includes("--concurrent");
const rounds=concurrent?5:1;
const features=7;
const caps=require('./azure-load.json');
const stages=concurrent?[1,2,3,4,5,6,7]:Object.keys(caps).map(Number);
const args=process.argv.slice(2);
const fresh=args.includes('--create-test-account');
const selection=args.find(a=>a.startsWith('--vu='));
const plan=selection?[Number(selection.slice(5))]:stages;
const started=new Date().toISOString();
const dir=path.join('hasil-deployment',(concurrent?'azure-concurrent-':'azure-7-')+started.replace(/[:.]/g,'-'));
const results=[];
const fmt=x=>Number.isFinite(x)?x.toFixed(2):'-';
function save(){
  const lines=['# PPPL 8 | Gambit | '+'Azure App Service','',started,
    results[0]?.base||'Target belum terverifikasi','',
    concurrent?'Satu sesi bersama. Setiap VU melakukan lima putaran dashboard, aktivitas, peringkat level dan streak, profil sendiri, shop dan banner. Tanpa batas RPS tetap. GET/s dihitung selama keseluruhan tahap termasuk login, logout dan pemeriksaan DB.':
    'Satu akun uji bersama. Tiap VU membaca tujuh fitur sekali. Tanpa sleep dan threshold performa. GET/s mencakup antrean k6, autentikasi dan pemeriksaan DB. Batas per tahap (VU/RPS) '+plan.map(v=>v+'/'+caps[v]).join(', ')+'.',
    'Status DB connected memeriksa SELECT 1. Penyedia database perlu dikonfirmasi dari konfigurasi deployment.',
    'Timeout per permintaan mengikuti bawaan k6 (60 detik). Latensi hanya mencakup GET fitur dengan respons HTTP.',
    '','| VU | Iterasi k6 | GET valid / tercatat | Galat HTTP/jaringan semua rute | Detik | GET/s | Median ms | p95 ms | Hasil |',
    '|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  for(const v of plan){
    const r=results.find(x=>x.vus===v);
    if(!r){lines.push('| '+v+' | - | - | - | - | - | - | - | Belum dijalankan |');continue;}
    lines.push('| '+[v,r.visits,r.valid+' / '+r.reads,r.httpErrors,fmt(r.seconds),fmt(r.reads/r.seconds),
      fmt(r.latency?.med),r.reads>=20?fmt(r.latency?.['p(95)']):'-',r.ok?'Selesai':'Terhenti'].join(' | ')+' |');
  }
  lines.push('','## Analisis','');
  for(const r of results){
    if(!r.ok){
      lines.push('Tahap '+r.vus+' VU tidak lengkap. '+(r.reason||'Periksa log k6.')+'. Dari '+r.planned+' GET fitur, '+r.valid+' valid, '+r.invalid+' gagal dan '+r.unrecorded+' belum tercatat. Tahap ini tidak membuktikan kapasitas maksimum.');
      continue;
    }
    const [name,m]=Object.entries(r.routes).sort((a,b)=>b[1].med-a[1].med)[0];
    lines.push('Pada '+r.vus+' VU, median tertinggi ada di '+name+' ('+fmt(m.med)+' ms). DB merespons sebelum dan sesudah tahap.');
  }
  lines.push('','VU mencakup waktu tunggu. Satu sesi bersama tidak dapat membuktikan kapasitas maksimum pengguna unik. p95 ditampilkan mulai 20 sampel. Detail rute ada di hasil.json.');
  fs.writeFileSync(dir+'/hasil.json',JSON.stringify({started,concurrent,rounds,features,plan,results},null,2));
  fs.writeFileSync(dir+'/laporan.md',lines.join('\n')+'\n');
}
async function measure(vus,player,{create=false,concurrent=true}={}){
  const rounds=concurrent?5:1;
  const start=new Date().toISOString();
  const child=spawn('k6',['run','--quiet','--no-usage-report','azure-stages.js'],{
    stdio:['ignore','pipe','pipe'],env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^K6_/i.test(k))),
      PROFILE:concurrent?'concurrent':'load',TEST_PLAYER:JSON.stringify(player),NEW_USER:create?'yes':'no',STAGE_VUS:String(vus)}});
  let data='',log='';
  child.stdout.on('data',s=>data+=s);
  child.stderr.on('data',s=>{process.stderr.write(s);log=(log+s).slice(-4096);});
  const [code]=await once(child,'close');
  let r={vus,visits:0,reads:0,valid:0,httpErrors:'-'};
  try{r=JSON.parse(data);}catch{}
  r.ok=code===0 && r.vus===vus && r.rpsCap===(concurrent?null:caps[vus]) && r.featureCount===features &&
    r.visits===vus*rounds && r.reads===features*rounds*vus && r.valid===r.reads &&
    r.requests===r.reads+4 && !r.failures && !r.httpErrors;
  if(!r.ok)r.reason=log.match(/\w+ gagal, HTTP \d+|Cookie sesi tidak lengkap/)?.[0]||'Periksa keluaran k6.';
  if(!r.ok && log.includes('request timeout'))r.reason+=' (request timeout)';
  r.planned=features*rounds*vus;
  r.invalid=r.reads-r.valid;
  r.unrecorded=r.planned-r.reads;
  r.started=start;
  r.finished=new Date().toISOString();
  console.log(vus,'VU | GET valid',r.valid,'| gagal',r.invalid,'| belum tercatat',r.unrecorded,'|',r.ok?'Selesai':'Terhenti');
  return r;
}
async function main(){
  if(!plan.every(v=>stages.includes(v))||args.some(a=>!['--concurrent','--create-test-account',selection].includes(a)))throw Error('Argumen tidak valid');
  const username='QA'+randomUUID().replaceAll('-','').slice(0,10);
  let player={username,email:username+'@example.invalid',password:'Aa9!'+randomUUID()};
  if(!fresh){
    try{
      const [account]=JSON.parse(fs.readFileSync('.env.accounts.local','utf8').replace(/^\uFEFF/,''));
      if(!account.username||!account.password)throw Error();
      player={username:account.username,password:account.password};
    }catch{throw Error('Isi .env.accounts.local dengan akun uji. Lihat GAMBIT-K6.md.');}
  }
  fs.mkdirSync(dir,{recursive:true});
  console.log(dir);
  for(const v of plan){
    console.log('Mulai',v,'VU');
    const r=await measure(v,player,{create:fresh&&v===plan[0],concurrent});
    results.push(r);
    save();
    if(!r.ok){
      process.exitCode=1;
      break;
    }
  }
}
module.exports={measure};
if(require.main===module)main().catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
