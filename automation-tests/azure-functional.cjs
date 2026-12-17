const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {spawnSync}=require('node:child_process');
process.chdir(__dirname);
function main(){
  const players=require('./check-accounts.cjs').accounts();
  const started=new Date().toISOString();
  const k6=spawnSync('k6',['run','--quiet','--no-usage-report','azure-functional.js'],{
    encoding:'utf8',stdio:['ignore','pipe','inherit'],
    env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^K6_/i.test(k))),
      TEST_PLAYERS:JSON.stringify(players),RUN_TAG:randomUUID().slice(0,8)}
  });
  if(k6.error)throw k6.error;
  let result;
  try{result=JSON.parse(k6.stdout);}catch{throw Error('Ringkasan k6 tidak tersedia.');}
  const dir='hasil-deployment/azure-16-'+started.replace(/[:.]/g,'-');
  fs.mkdirSync(dir,{recursive:true});
  const totals=['Lulus','Gagal','Belum diuji','Tanpa respons HTTP'].map(status=>result.rows.filter(x=>x.status===status).length+' '+status).join(' | ');
  const lines=['# PPPL 8 | Pemeriksaan fungsi API Azure','',started+' | '+result.base,'',totals,'',
    '| Kasus | Perilaku API | Hasil |','|---|---|---|',
    ...result.rows.map(r=>'| '+[r.id,r.name,r.status].join(' | ')+' |'),'',
    'Belum diuji berarti prasyarat data atau langkah sebelumnya belum terpenuhi. Pemeriksaan ini tidak mencakup tampilan browser atau identitas penyedia database.'];
  fs.writeFileSync(dir+'/hasil.json',JSON.stringify({started,...result},null,2));
  fs.writeFileSync(dir+'/laporan.md',lines.join('\n')+'\n');
  console.log(dir,totals);
  if(k6.status!==0||result.rows.some(r=>r.status!=='Lulus'))process.exitCode=1;
}
try{main();}catch(e){console.error(e.message);process.exitCode=1;}
