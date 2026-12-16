import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate, Counter } from "k6/metrics";
import exec from "k6/execution";

const host = "https://habit-daily-quest-phi.vercel.app";
const cases = [
  ["home", "/", 200, "HTML Gambit memuat elemen root",
    r => r.body.includes("Gambit") && r.body.includes('id="root"')],
  ["db", "/api/health/db", 200, "status connected",
    r => r.json().status === "connected"],
  ["banner", "/api/banner/limited-status", 200, "Status dan isi banner konsisten",
    r => {
      const b = r.json();
      return b.isActive === false ? b.currentBanner === null :
        b.isActive === true && !!b.currentBanner?.name && b.currentBanner.timeRemaining > 0;
    }],
  ["guest", "/api/dashboard", 401, "Tamu ditolak dengan pesan sesi tidak ditemukan",
    r => r.json().error === "Akses ditolak. Sesi tidak ditemukan."],
];

const scenarios = {};
const metrics = {};
const thresholds = {};
for (const [phase, vus, startTime] of [["awal", 1, "0s"], ["bersama", 3, "45s"]]) {
  scenarios[phase] = {
    executor: "per-vu-iterations", vus, iterations: 5, startTime,
    maxDuration: "40s", gracefulStop: "0s",
  };
  for (const [id] of cases) {
    const key = phase + "_" + id;
    metrics[key] = {
      time: new Trend(key + "_ms", true),
      valid: new Rate(key + "_valid"),
      errors: new Rate(key + "_error"),
      count: new Counter(key + "_count"),
    };
    thresholds[key + "_ms"] = ["p(95)<1000"];
    thresholds[key + "_valid"] = ["rate==1"];
    thresholds[key + "_error"] = ["rate<0.01"];
    thresholds[key + "_count"] = ["count==" + vus * 5];
  }
}

export const options = {
  scenarios, thresholds,
  summaryTrendStats: ["avg", "med", "p(95)", "max"],
};

export default function () {
  for (const [id, path, status, expected, validate] of cases) {
    const key = exec.scenario.name + "_" + id;
    const m = metrics[key];
    const r = http.get(host + path, {
      timeout: "5s", redirects: 0, tags: { name: path },
      responseCallback: http.expectedStatuses(status),
    });
    let valid = false;
    try {
      valid = r.status === status && validate(r);
    } catch {
      // HTML or malformed JSON on an API route must fail the check.
    }
    check(r, { [key + " " + expected]: () => valid });
    m.valid.add(valid);
    m.errors.add(r.status !== status);
    m.time.add(r.timings.duration);
    m.count.add(1);
    if (!valid) console.warn(key + " HTTP " + r.status + " " + (r.error || "respons tidak sesuai"));
    sleep(1);
  }
}

export function handleSummary(data) {
  const ended = new Date().toISOString();
  const report = [
    "# 8. Pengujian otomatis Gambit dengan Grafana k6", "",
    "Target " + host + " | Selesai " + ended, "",
    "Pengujian memeriksa fungsi HTTP dan waktu respons pada dua tingkat beban ringan. Setiap pengguna virtual (VU) menjalankan lima putaran berurutan dengan jeda satu detik setelah setiap GET. Tahap awal memakai 1 VU, lalu tahap kedua memakai 3 VU mulai detik ke-45. Batas setiap tahap 40 detik dan batas setiap permintaan 5 detik. Target total 80 permintaan.", "",
    "## 8.1 Skenario fungsional", "",
    "| ID | GET | HTTP | Hasil yang diharapkan |", "|---|---|---:|---|",
    ...cases.map(([id,path,status,expected]) => "| " + [id,path,status,expected].join(" | ") + " |"),
    "", "## 8.2 Hasil pengukuran", "",
    "Kriteria usulan per baris adalah jumlah sampel lengkap, seluruh pemeriksaan fungsi lulus, status HTTP di luar ekspektasi kurang dari 1%, dan p95 di bawah 1.000 ms. Respons 401 pada dashboard tanpa sesi adalah hasil yang diharapkan. Durasi HTTP mencakup pengiriman, penantian dan penerimaan respons.", "",
    "| VU | ID | Sampel | Fungsi lulus | Galat HTTP | Rerata (ms) | p95 (ms) | Hasil |",
    "|---:|---|---:|---:|---:|---:|---:|---|",
  ];
  const analysis = [];
  const baseline = {};
  let passed = 0;
  const fmt = n => Number.isFinite(n) ? n.toFixed(2) : "-";
  for (const [phase, config] of Object.entries(scenarios)) {
    for (const [id] of cases) {
      const key = phase + "_" + id;
      const values = suffix => data.metrics[key + suffix]?.values || {};
      const n = values("_count").count || 0;
      const target = config.vus * config.iterations;
      const valid = values("_valid").rate;
      const errors = values("_error").rate;
      const time = values("_ms");
      const p = time["p(95)"];
      const reasons = [];
      if (n !== target) reasons.push("sampel tidak lengkap");
      if (n && valid !== 1) reasons.push("pemeriksaan fungsi gagal");
      if (n && !(errors < 0.01)) reasons.push("galat HTTP melewati batas");
      if (n && !(p < 1000)) reasons.push("p95 tidak memenuhi target");
      if (!reasons.length) passed++;
      else analysis.push("- " + key + " mengalami masalah berikut — " + reasons.join(", ") + ".");
      report.push("| " + [config.vus,id,n + "/" + target,n ? fmt(valid*100)+"%" : "-",
        n ? fmt(errors*100)+"%" : "-",n ? fmt(time.avg) : "-",n ? fmt(p) : "-",
        reasons.length ? "Gagal" : "Lulus"].join(" | ") + " |");
      if (n === target && valid === 1 && Number.isFinite(p)) {
        if (phase === "awal") baseline[id] = p;
        else if (baseline[id] !== undefined) {
          const diff = p - baseline[id];
          analysis.push("- Pada " + id + ", p95 " + (diff === 0 ? "tetap" :
            (diff > 0 ? "naik " : "turun ") + fmt(Math.abs(diff)) + " ms") + " saat beban berubah dari 1 ke 3 VU.");
        }
      }
    }
  }
  report.push("", "## 8.3 Analisis dan batasan", "",
    passed + " dari 8 kombinasi skenario dan beban memenuhi seluruh kriteria.", "", ...analysis, "",
    "Perbandingan hanya dilakukan untuk respons valid dengan sampel lengkap. Dengan 5 dan 15 sampel per rute, p95 sensitif terhadap nilai ekstrem. Jaringan, cache dan waktu inisialisasi Vercel dapat memengaruhi selisih antartahap. Ulangi beberapa kali pada waktu berbeda sebelum menarik kesimpulan tentang kapasitas.", "",
    "Cakupan terbatas pada HTTP publik dan akses tamu. Skrip tidak menjalankan JavaScript antarmuka, login, perubahan habit, atau gacha. Uji beban lebih tinggi dan transaksi akun sebaiknya dilakukan di lingkungan staging dengan data uji.", "");
  const md = report.join("\n");
  return { stdout: md, "hasil-live.md": md, "hasil-live.json": JSON.stringify({host, ended, ...data}, null, 2) };
}
