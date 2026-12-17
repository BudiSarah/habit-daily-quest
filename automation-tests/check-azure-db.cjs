const {spawnSync}=require('node:child_process');
const app='gambit-web-171225';

function diagnose(result){
  const err=result.stderr||'';
  if(result.error?.code==='ETIMEDOUT')return 'Azure CLI melewati batas waktu 30 detik.';
  if(result.error?.code==='ENOENT'||/not recognized|tidak dikenali/i.test(err))return 'Azure CLI tidak ditemukan. Cek where az di CMD.';
  if(/PermissionError|WinError 5|Errno 13/i.test(err))return 'Windows menolak akses file lokal Azure CLI. Cek izin folder %USERPROFILE%\\.azure atau AZURE_CONFIG_DIR.';
  if(/az login|AADSTS|not logged in|expired|refresh token/i.test(err))return 'Sesi Azure belum aktif atau kedaluwarsa. Jalankan az login di CMD.';
  if(/AuthorizationFailed|Forbidden|does not have authorization|403/i.test(err))return 'Azure menolak izin akun untuk operasi ini. Minta pengelola App Service memeriksa konfigurasi.';
  if(/subscription/i.test(err))return 'Periksa subscription aktif dengan az account list -o table.';
  if(/connection|socket|SSL|ProxyError|resolve|timeout/i.test(err))return 'Periksa koneksi jaringan ke Azure.';
  return 'Azure CLI gagal (kode '+(result.error?.code||result.status)+'). Cek az account show --query state -o tsv dan az webapp list --query "[].name" -o tsv.';
}

function query(stage,command,filter){
  // Keep CLI output private. In particular, never log app settings or raw stderr.
  const cmd='az.cmd '+command+' --query "'+filter+'" --output tsv --only-show-errors';
  const result=spawnSync('cmd.exe',['/d','/s','/c','"'+cmd+'"'],{
    windowsVerbatimArguments:true,windowsHide:true,encoding:'utf8',timeout:30000
  });
  if(result.status!==0)throw Error(stage+' gagal. '+diagnose(result));
  return result.stdout.trim();
}

function config(){
  const state=query('Pemeriksaan akun','account show','state');
  if(state!=='Enabled')throw Error('Subscription belum aktif. Periksa az account list -o table.');
  const group=query('Pencarian App Service','webapp list',"[?name=='"+app+"'].resourceGroup");
  if(!group)throw Error(app+' tidak terlihat di subscription aktif. Periksa az account list -o table atau akses akun ke aplikasi kelompok.');
  if(!/^[a-z0-9_.-]+$/i.test(group))throw Error('Periksa resource group App Service di portal.');
  const value=query('Pembacaan pengaturan App Service','webapp config appsettings list --resource-group '+group+' --name '+app,"[?name=='DATABASE_URL'].value");
  if(!value)throw Error('DATABASE_URL tidak ditemukan di pengaturan App Service.');
  let url;
  try{url=new URL(value);}catch{}
  if(!url||!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname.toLowerCase().endsWith('.postgres.database.azure.com')){
    throw Error('Host Azure PostgreSQL belum dapat dikonfirmasi. Periksa referensi Key Vault atau domain privat di portal.');
  }
  console.log('Host DATABASE_URL cocok dengan Azure Database for PostgreSQL.');
}

async function health(){
  let r;
  try{
    r=await fetch('https://'+app+'.azurewebsites.net/api/health/db',{redirect:'manual',signal:AbortSignal.timeout(12000)});
  }catch(e){throw Error('Tidak ada respons HTTP dari App Service ('+(e.cause?.code||e.name)+').');}
  const body=await r.json().catch(()=>null);
  if(body?.status==='disconnected')throw Error('Backend melaporkan database disconnected (HTTP '+r.status+').');
  if(!r.ok||body?.status!=='connected')throw Error('Respons /api/health/db belum sesuai (HTTP '+r.status+').');
  console.log('Backend berhasil menjalankan SELECT 1 (connected). Penyedia DB diperiksa terpisah.');
}

async function main(){
  const only=process.argv.includes('--health-only');
  for(const test of only?[health]:[health,config]){
    try{await test();}catch(e){console.error(e.message);process.exitCode=1;}
  }
}
if(require.main===module)main();
module.exports={diagnose,config,health};
