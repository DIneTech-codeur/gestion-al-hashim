import { fr, mention, rankText, SUBJECTS, type Report } from "./subjects";

export interface BulletinData {
  year: string; period: number; lastName: string; firstName: string; arabicName: string; memorisation: string;
  report: Report;
  seals: Record<string, string>;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ar = (t: string) => `<span lang="ar" dir="rtl">${t}</span>`;

// Page HTML imprimable : le navigateur écrit l'arabe correctement.
export function bulletinHtml(d: BulletinData, origin: string) {
  const t = d.report.periods[d.period];
  const r = t.average === null ? null : mention(t.average);
  const year = d.period === 3 ? d.report.annual : null;
  const start = Number(d.year.slice(0, 4));
  const hijri = `${start - 578}-${start - 579}`;
  const taken = SUBJECTS.filter((s) => t.lines.some((x) => x.subject === s.name));
  const groups = [...new Set(taken.map((s) => s.group))];
  const dense = taken.length > 9;
  const height = dense ? 6.5 : 9.5;
  const lines = groups.map((group, g) => taken.filter((s) => s.group === group).map((s, j, all) => {
    const line = t.lines.find((x) => x.subject === s.name)!;
    const cell = (v?: number | null) => (v === undefined || v === null ? "" : fr(v));
    const first = g === 0 && j === 0;
    return `<tr>
${first ? `<td class="obs" rowspan="${taken.length + 1}">${observations()}</td>` : ""}
<td>${cell(line.notes.I1)}</td><td>${cell(line.notes.I2)}</td><td>${cell(line.notes.D1)}</td><td>${cell(line.notes.D2)}</td><td class="n">${cell(line.average)}</td>
${s.name === "Conduite" ? `<td class="n" colspan="2">20</td>` : `<td class="n">10</td><td class="n">20</td>`}
<td class="mat"><b>${s.name}</b>${ar(s.ar)}</td>
${j === 0 ? `<td class="num" rowspan="${all.length}">${g + 1}</td>` : ""}
</tr>`;
  }).join("")).join("");

  function observations() {
    const block = (label: string, arabic: string, value: string) => `<div><b>${label} ${ar(arabic)}</b><p>${value || "&nbsp;"}</p></div>`;
    return block("Résultat", "النتيجة", r ? (r.admis ? `Admis ${ar("ناجح")}` : `Non admis ${ar("راسب")}`) : "") +
      block("Mention", "التقدير", r ? `${r.label} ${ar(r.ar)}` : "") +
      block("Pourcentage", "نسبة مئوية", r ? `${r.percent.toFixed(2).replace(".", ",")} %` : "") +
      block("Rang", "الترتيب", t.rank ? rankText(t.rank) : "") +
      block("Niveau de mémorisation", "مقدار الحفظ", esc(d.memorisation));
  }

  const head = (a: string, b: string) => `<th>${a}<br>${ar(b)}</th>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bulletin T${d.period} ${esc(d.lastName)} ${esc(d.firstName)}</title>
<style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Times New Roman",serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{width:190mm;margin:0 auto}
header{display:grid;grid-template-columns:1fr 34mm 1fr;align-items:center;text-align:center;font-weight:bold;font-size:11pt;border-bottom:2px solid #1d4e89;padding-bottom:3mm}
header .bsm{display:block;white-space:nowrap;font-size:10pt}
header img{width:23mm;display:block;margin:1mm auto 0}
[lang=ar]{font-family:"Amiri","Noto Naskh Arabic","Traditional Arabic",serif;unicode-bidi:isolate}
h2,h3{text-align:center;color:#1d4e89;font-size:13pt;margin-top:5mm}
h3{display:flex;justify-content:center;gap:18mm;text-decoration:underline;font-weight:normal}
.infos{display:flex;justify-content:space-between;align-items:center;margin-top:5mm;color:#1d4e89;font-weight:bold}
.date{border:1.5px solid #1d4e89;padding:1.5mm 4mm}
.nom{display:flex;justify-content:space-between;margin:4mm 0 2mm;font-size:13pt;font-weight:bold}
table{width:100%;border-collapse:collapse;border:2px solid #111;table-layout:fixed}
th,td{border:1px solid #333;text-align:center;padding:1mm;font-size:10.5pt}
th{height:15mm;padding:0}
td{height:${height}mm}
.mat{text-align:left;padding-left:2mm}
.bilan{text-align:center;font-weight:bold;margin-top:2mm}
.mat span{float:right;padding-right:2mm}
.n{font-weight:bold}
.obs div{padding:3mm 0;border-bottom:2px solid #111;margin:0 4mm}
.obs div:last-child{border:0}
.obs p{color:#1f6b35;font-weight:bold;font-size:12pt;margin-top:2mm}
footer{display:grid;grid-template-columns:1fr 1fr;gap:20mm;margin-top:7mm;text-align:center;font-weight:bold}
footer img{display:block;margin:1mm auto 0;max-height:42mm;max-width:75mm}
@media screen{body{background:#ddd}main{background:#fff;padding:8mm;width:206mm}}
</style><style>${dense ? "td{font-size:9.5pt;padding:0 1mm}th{height:12mm}footer{margin-top:4mm}footer img{max-height:32mm}h2,h3,.infos{margin-top:3mm}" : ""}</style></head><body><main>
<header>
<div>REPUBLIQUE DU BENIN<br>CENTRE AL HASHIM<br>ATELIER D’APPRENTISSAGE DU QURAN ET DES METIERS “AL HASHIM”</div>
<div><span class="bsm" lang="ar" dir="rtl">بسم الله الرحمن الرحيم</span><img src="${origin}/logo.jpg" alt=""></div>
<div lang="ar" dir="rtl">جمهورية بنين<br>مركز الهاشم<br>ورشة تعليم القرآن الكريم والحرف<br>"الهاشم"</div>
</header>
<h2>${ar("إدارة الامتحانات وشؤون الطلبة")}<br><u>Direction des Examens et Affaires des Etudiants</u></h2>
<h3><span>BULLETIN DE NOTES - TRIMESTRE ${d.period}</span>${ar("كشف الدرجات")}</h3>
<div class="infos"><span>ANNEE SCOLAIRE : ${esc(d.year)}</span><span lang="ar" dir="rtl">العام الدراسي: ${hijri} هـ</span><span class="date">${ar("تاريخ")} : ${new Date().toLocaleDateString("fr-FR")}</span></div>
<div class="nom"><span>NOM : ${esc(d.lastName.toUpperCase())} ${esc(d.firstName)}</span><span lang="ar" dir="rtl">الاسم: ${esc(d.arabicName)}</span></div>
<table>
<colgroup><col style="width:21%"><col style="width:6.5%"><col style="width:6.5%"><col style="width:6.5%"><col style="width:6.5%"><col style="width:9%"><col style="width:6%"><col style="width:6%"><col><col style="width:5%"></colgroup>
<tr>${head("Observations", "الملاحظات")}${head("I1", "س١")}${head("I2", "س٢")}${head("D1", "ف١")}${head("D2", "ف٢")}${head("Moy.", "المعدل")}${head("Min", "الصغرى")}${head("Max", "الكبرى")}<th colspan="2">Matières<br>${ar("المواد الدراسية")}</th></tr>
${lines}
<tr><td colspan="4"></td><td class="n">${t.total === null ? "" : fr(t.total)}</td><td class="n">${taken.length * 10}</td><td class="n">${taken.length * 20}</td><td class="mat" colspan="2"><b>TOTAL</b>${ar("المجموع")}</td></tr>
</table>
<p class="bilan">Moyenne du trimestre : ${t.average === null ? "incomplète" : `${fr(t.average)} / 20`}</p>
${d.period === 3 ? `<p class="bilan">${[1, 2, 3].map((p) => { const a = d.report.periods[p].average; return `T${p} : ${a === null ? "-" : fr(a)}`; }).join(" &nbsp; ")} &nbsp; | &nbsp; Moyenne annuelle : ${year!.average === null ? "incomplète" : `${fr(year!.average)} / 20 - Rang : ${rankText(year!.rank)} - ${mention(year!.average).label} - ${mention(year!.average).admis ? "Admis" : "Non admis"}`}</p>` : ""}
<footer>
<div><u>Le Directeur</u><br>${d.seals.directeur ? `<img src="${d.seals.directeur}" alt="">` : `${ar("المدير")}<br><br><br><br>BABONI Miftar`}</div>
<div><u>Le cachet du Centre</u>${d.seals.centre ? `<img src="${d.seals.centre}" alt="">` : `<br>${ar("ختم المركز")}`}</div>
</footer>
</main></body></html>`;
}

// À appeler directement au clic, sinon le navigateur bloque la fenêtre.
export function printBulletin(d: BulletinData) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(bulletinHtml(d, window.location.origin));
  win.document.close();
  const images = [...win.document.images].map((img) => img.decode().catch(() => undefined));
  void Promise.all(images).then(() => win.print());
  return true;
}
