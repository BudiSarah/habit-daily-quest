const fs=require('node:fs');
const path=require('node:path');
const {accounts}=require('./check-accounts.cjs');
const {runFunctional,transactionTable}=require('./azure-functional.cjs');
const {measure}=require('./azure-stages.cjs');
const caps=require('./azure-load.json');
const stages=Object.keys(caps).map(Number);
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'–';
const rate=r=>r.reads/r.seconds;
const p95=r=>r.latency?.['p(95)'];
const label=r=>r.phase+' '+r.vus+' VU';
function comparison(a,b){
  if(!a?.ok||!b?.ok)return 'Data belum lengkap untuk perbandingan.';
  return 'Dari '+label(a)+' ke '+label(b)+', p95 berubah dari '+fmt(p95(a))+' menjadi '+fmt(p95(b))+
    ' ms. Laju GET berubah dari '+fmt(rate(a))+' menjadi '+fmt(rate(b))+' per detik.';
}
function save(dir,report){
  const {functional,results}=report;
  const load=results.filter(r=>r.phase==='Beban');
  const baseline=results.find(r=>r.phase==='Awal');
  const complete=load.filter(r=>r.ok);
  const high=complete.at(-1);
  const failed=load.find(r=>!r.ok);
  const recovery=results.find(r=>r.phase==='Pemulihan');
  const lines=['# PPPL 8 | Pengujian API Gambit di Azure','',functional.base+' | '+report.started,'',
    '## Fungsi','',functional.totals,'','[Detail 12 kasus termasuk TC-19A dan TC-25A](fungsi/laporan.md)','',
    ...transactionTable(functional.timings),
    '## Performa dan beban','',
    'Satu sesi bersama per tahap. Setiap putaran membaca tujuh fitur tanpa sleep atau threshold performa. Hanya tahap beban memakai batas RPS. GET/detik dihitung selama keseluruhan tahap termasuk autentikasi dan pemeriksaan DB. Latensi hanya mencakup GET fitur dengan respons HTTP.',
    '','| Tahap | Batas RPS | Putaran per VU | Valid / tercatat | Gagal | Belum tercatat | GET/detik | Median ms | p95 ms | Hasil |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  for(const r of results){
    lines.push('| '+[label(r),r.rpsCap??'–',r.rounds??'–',r.valid+'/'+r.reads,r.invalid,r.unrecorded,fmt(rate(r)),fmt(r.latency?.med),fmt(p95(r)),r.ok?'Selesai':r.reason].join(' | ')+' |');
  }
  lines.push('',complete.length+' dari 7 tahap beban selesai. '+(report.note||''),'',
    '## Evaluasi saat beban meningkat','',comparison(complete.at(-2),high),'');
  for(let i=1;i<complete.length;i++){
    const a=complete[i-1],b=complete[i];
    const slowdown=p95(b)>p95(a)&&rate(b)<=rate(a);
    lines.push('- '+a.vus+' ke '+b.vus+' VU, perubahan p95 '+fmt(p95(b)-p95(a))+
      ' ms dan perubahan GET/detik '+fmt(rate(b)-rate(a))+'.'+(slowdown?' Respons melambat tanpa kenaikan throughput.':''));
  }
  if(failed)lines.push('',label(failed)+' berhenti. '+failed.reason+'. Sampel parsial dikeluarkan dari perbandingan.');
  const pending=stages.filter(v=>!load.some(r=>r.vus===v));
  if(pending.length)lines.push('','Tahap yang belum dijalankan (VU) '+pending.join(', ')+'.');
  lines.push('','Batas laju k6 dapat menimbulkan antrean. Jumlah VU tidak menunjukkan jumlah pengguna unik atau request simultan. Data ini belum menetapkan titik jenuh atau penyebab galat.',
    '','## Pemulihan','',recovery?comparison(baseline,recovery):'Belum dijalankan.','');
  if(recovery)lines.push(recovery.ok?'Login, tujuh rute baca, logout dan pemeriksaan DB berhasil setelah beban. Satu pengukuran tidak menentukan durasi pemulihan.':'Pemeriksaan setelah beban tidak selesai. Periksa hasil.json dan log layanan.','');
  lines.push('## Detail per fitur (ms)','','| Tahap | Fitur | Rerata | Median | p90 | p95 | p99 | Maksimum |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
    ...results.flatMap(r=>Object.entries(r.routes||{}).map(([key,m])=>'| '+[label(r),key,...['avg','med','p(90)','p(95)','p(99)','max'].map(k=>fmt(m[k]))].join(' | ')+' |')),
    '','Persentil per fitur pada jumlah sampel kecil bersifat deskriptif. Status connected hanya mengonfirmasi pemeriksaan DB saat itu.');
  fs.writeFileSync(path.join(dir,'hasil.json'),JSON.stringify(report,null,2));
  fs.writeFileSync(path.join(dir,'laporan.md'),lines.join('\n')+'\n');
}
async function main(){
  const players=accounts();
  const started=new Date().toISOString();
  const dir=path.join('hasil-deployment','azure-all-'+started.replace(/[:.]/g,'-'));
  console.log(dir);
  const functional=runFunctional(players,12,path.join(dir,'fungsi'));
  const report={started,stages,caps,functional,results:[]};
  const blocked=functional.rows.some(r=>r.status==='Belum diuji');
  if(!functional.completed||functional.rows.some(r=>!['Lulus','Belum diuji'].includes(r.status))||
    ['TC-06','TC-16','TC-36'].some(id=>!functional.rows.some(r=>r.id===id&&r.status==='Lulus'))){
    report.note='Beban tidak dimulai karena pemeriksaan fungsi gagal atau layanan tidak terverifikasi.';
    save(dir,report);
    process.exitCode=1;
    return;
  }
  if(blocked){
    report.note='Sebagian kasus fungsional belum diuji. Periksa data akun sebelum mengulang.';
    process.exitCode=1;
  }
  save(dir,report);
  async function phase(name,vus){
    const concurrent=name!=='Beban';
    console.log(name,vus,'VU',concurrent?'tanpa batas RPS':'batas '+caps[vus]+' RPS');
    const result=await measure(vus,players[0],{concurrent});
    report.results.push({phase:name,...result});
    save(dir,report);
    if(!result.ok)process.exitCode=1;
    return result.ok;
  }
  if(!await phase('Awal',1))return;
  try{
    for(const v of stages)if(!await phase('Beban',v))return;
  }finally{
    await phase('Pemulihan',1);
  }
}
main().catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
