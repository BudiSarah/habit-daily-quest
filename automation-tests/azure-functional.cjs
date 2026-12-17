const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {spawnSync}=require('node:child_process');
process.chdir(__dirname);
function transactionTable(timings){
  const fmt=n=>Number.isFinite(n)?n.toFixed(2):'–';
  const passed=timings.filter(t=>t.status==='Lulus'&&Number.isFinite(t.durationMs));
  const slowest=passed.slice().sort((a,b)=>b.durationMs-a.durationMs)[0];
  return ['## Performa transaksi akun A','',
    '| Transaksi | Acuan | HTTP | Durasi (ms) | Tunggu respons (ms) | Validasi |',
    '|---|---|---:|---:|---:|---|',
    ...timings.map(t=>'| '+[t.name,t.reference,t.http||'–',fmt(t.durationMs),fmt(t.waitingMs),t.status].join(' | ')+' |'),'',
    passed.length+' dari 6 transaksi tervalidasi.'+(passed.length>1?' Durasi tertinggi pada percobaan ini tercatat saat '+slowest.name+' ('+fmt(slowest.durationMs)+' ms).':''),
    'Setiap operasi diukur paling banyak sekali. Durasi HTTP mencakup pengiriman, waktu tunggu respons dan penerimaan. Waktu tunggu sudah termasuk dalam durasi. Permintaan validasi terpisah dan rendering browser tidak dihitung. Logout adalah pemeriksaan pendukung di luar jumlah kasus.',''];
}
function runFunctional(players,count,output){
  const started=new Date().toISOString();
  const k6=spawnSync('k6',['run','--quiet','--no-usage-report','azure-functional.js'],{
    encoding:'utf8',stdio:['ignore','pipe','inherit'],
    env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^K6_/i.test(k))),
      CASE_COUNT:String(count),TEST_PLAYERS:JSON.stringify(players),RUN_TAG:randomUUID().slice(0,8)}
  });
  if(k6.error)throw k6.error;
  let result;
  try{result=JSON.parse(k6.stdout);}catch{throw Error('Ringkasan k6 tidak tersedia.');}
  if(result.rows.length!==count||result.timings?.length!==6)throw Error('Ringkasan k6 tidak lengkap.');
  const dir=output||'hasil-deployment/azure-'+count+'-'+started.replace(/[:.]/g,'-');
  fs.mkdirSync(dir,{recursive:true});
  const totals=['Lulus','Gagal','Belum diuji','Tanpa respons HTTP'].map(status=>result.rows.filter(x=>x.status===status).length+' '+status).join(' | ');
  const lines=['# PPPL 8 | '+count+' kasus fungsi API Azure','',started+' | '+result.base,'',totals,'',
    ...(count===12?['TC-19A dan TC-25A merupakan variasi skenario normal dari nomor 7. Pengujian ini tidak mensyaratkan kenaikan level atau jaminan SSR pada hard pity.','']:[]),
    '| Kasus | Perilaku API | Hasil |','|---|---|---|',
    ...result.rows.map(r=>'| '+[r.id,r.name,r.status].join(' | ')+' |'),'',
    'Belum diuji berarti prasyarat data atau langkah sebelumnya belum terpenuhi. Pemeriksaan ini tidak mencakup tampilan browser atau identitas penyedia database.','',
    ...transactionTable(result.timings)];
  const summary={started,...result,completed:k6.status===0&&result.timings.find(t=>t.key==='logout')?.status==='Lulus',totals};
  fs.writeFileSync(dir+'/hasil.json',JSON.stringify(summary,null,2));
  fs.writeFileSync(dir+'/laporan.md',lines.join('\n')+'\n');
  console.log(dir,totals);
  console.table(result.timings.map(t=>({transaksi:t.name,HTTP:t.http||'–',ms:t.durationMs?.toFixed(2)??'–',validasi:t.status})));
  return summary;
}
module.exports={runFunctional,transactionTable};
if(require.main===module){
  try{
    const result=runFunctional(require('./check-accounts.cjs').accounts(),process.argv.includes('--standard')?12:16);
    if(!result.completed||result.rows.some(r=>r.status!=='Lulus'))process.exitCode=1;
  }catch(e){console.error(e.message);process.exitCode=1;}
}
