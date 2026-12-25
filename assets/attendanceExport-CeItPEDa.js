const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/pdfGenerator-DS6VnGme.js","assets/rolldown-runtime-tkvu1Uhr.js","assets/vite-preload-CcJL2XWe.js"])))=>i.map(i=>d[i]);
import{n as e}from"./school-store-DXSi8onZ.js";import{g as t,h as n}from"./pupilsCsv-DrhelmxN.js";import{t as r}from"./vite-preload-CcJL2XWe.js";function i(e){return String(e??``).replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&#39;`)}function a(e){let[t,n]=String(e||``).split(`-`),r=Number(t),i=Number(n);return!Number.isFinite(r)||!Number.isFinite(i)||i<1||i>12?e||`Current Month`:new Date(r,i-1,1).toLocaleDateString(`en-US`,{month:`long`,year:`numeric`})}function o(e,t,n){if(e.length===0)return[[]];let r=[];r.push(e.slice(0,t));let i=t;for(;i<e.length;)r.push(e.slice(i,i+n)),i+=n;return r}function s(e,t,n){let r=e.filter(e=>e.status!==`graduated`&&e.status!==`withdrawn`&&e.status!==`transferred`);if(t===`all`)return{scopedStudents:[...r].sort((e,t)=>{let n=`${e.class_name||``}`.localeCompare(`${t.class_name||``}`);return n===0?`${e.last_name} ${e.first_name}`.localeCompare(`${t.last_name} ${t.first_name}`):n}),classLabel:`All Classes (School-Wide)`};let i=n.find(e=>e.class_id===t),a=i?`${i.class_name}${i.section?` (${i.section})`:``}`:`Class #${t}`;return{scopedStudents:r.filter(e=>e.class_id===t).sort((e,t)=>`${e.last_name} ${e.first_name}`.localeCompare(`${t.last_name} ${t.first_name}`)),classLabel:a}}function c(e){let{systemInfo:t,reportTitle:n,reportSubtitle:r,metaPairs:a,kpiBoxesHtml:o=``,bodyHtml:s,pageNumber:c,totalPages:l,showSignatures:u=!1}=e,d=t.school_name||`RYN SCHOOL MANAGEMENT SYSTEM`,f=t.address||``,p=t.phone||``,m=t.logo_url||``,h=new Date().toLocaleString(),g=m?`<img src="${i(m)}" alt="School Crest" width="54" height="54" style="width: 54px; height: 54px; object-fit: contain; display: block;" />`:`<div style="width: 48px; height: 48px; border: 1.5px solid #198A00; background: #ecfdf5; color: #198A00; font-weight: 700; font-size: 20px; line-height: 46px; text-align: center; border-radius: 6px;">${i(d.charAt(0).toUpperCase())}</div>`,_=a.map(e=>`
      <td style="padding: 4px 8px; vertical-align: top;">
        <div style="font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.04em;">${i(e.label)}</div>
        <div style="font-size: 11px; color: #0f172a; font-weight: 700; margin-top: 1px;">${i(e.value)}</div>
      </td>`).join(``),v=u?`
      <table style="width: 100%; border-collapse: collapse; margin-top: 18px; table-layout: fixed;">
        <tr>
          <td style="width: 45%; padding-top: 22px; border-bottom: 1px solid #94a3b8;"></td>
          <td style="width: 10%;"></td>
          <td style="width: 45%; padding-top: 22px; border-bottom: 1px solid #94a3b8;"></td>
        </tr>
        <tr>
          <td style="padding-top: 4px; font-size: 9.5px; color: #475569; font-weight: 600;">Class Teacher / Register Officer</td>
          <td></td>
          <td style="padding-top: 4px; font-size: 9.5px; color: #475569; font-weight: 600;">Headteacher / Administration Stamp</td>
        </tr>
      </table>`:``;return`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${i(n)} - ${i(d)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .report-sheet {
      width: 794px;
      margin: 0 auto;
      background: #ffffff;
      padding: 18px 22px;
    }
  </style>
</head>
<body>
  <div class="report-sheet">
    <!-- Subtle Zambian National Ribbon -->
    <table style="width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 10px;">
      <tr>
        <td style="width: 70%; height: 4px; background-color: #198A00; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #DE2010; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #000000; padding: 0;"></td>
        <td style="width: 10%; height: 4px; background-color: #EF7D00; padding: 0;"></td>
      </tr>
    </table>

    <!-- School Header -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
      <tr>
        <td style="width: 64px; vertical-align: middle;">${g}</td>
        <td style="vertical-align: middle; padding-left: 10px;">
          <div style="font-size: 15px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em;">${i(d)}</div>
          ${f||p?`<div style="font-size: 10px; color: #475569; margin-top: 2px;">${i([f,p].filter(Boolean).join(` · `))}</div>`:``}
          <div style="font-size: 13px; font-weight: 800; color: #198A00; margin-top: 4px;">${i(n)}</div>
          <div style="font-size: 10px; color: #334155; margin-top: 1px;">${i(r)}</div>
        </td>
        <td style="width: 140px; text-align: right; vertical-align: top; font-size: 9px; color: #64748b;">
          <div style="font-weight: 700; color: #0f172a;">Page ${c} of ${l}</div>
          <div style="margin-top: 2px;">Generated:</div>
          <div>${i(h)}</div>
        </td>
      </tr>
    </table>

    <!-- Metadata Bar -->
    <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border: 1px solid #e2e8f0; border-top: 2px solid #198A00; margin-bottom: 10px; table-layout: fixed;">
      <tr>${_}</tr>
    </table>

    ${o}
    ${s}
    ${v}
  </div>
</body>
</html>`}function l(e){let t=e.toLowerCase();return t===`present`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#dcfce7;color:#166534;font-weight:700;font-size:9px;text-transform:uppercase;">Present</span>`:t===`absent`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#ffe4e6;color:#9f1239;font-weight:700;font-size:9px;text-transform:uppercase;">Absent</span>`:t===`late`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#fef3c7;color:#92400e;font-weight:700;font-size:9px;text-transform:uppercase;">Late</span>`:t===`excused`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:9px;text-transform:uppercase;">Excused</span>`:t===`half_day`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#e0e7ff;color:#3730a3;font-weight:700;font-size:9px;text-transform:uppercase;">Half Day</span>`:t===`on_leave`?`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#f3e8ff;color:#6b21a8;font-weight:700;font-size:9px;text-transform:uppercase;">On Leave</span>`:`<span style="display:inline-block;padding:2px 7px;border-radius:4px;background:#f1f5f9;color:#475569;font-weight:700;font-size:9px;text-transform:uppercase;">Unmarked</span>`}function u(e){let{date:t,classId:n,classes:r,students:i,attendanceRecords:a,liveOverrides:o}=e,{scopedStudents:c,classLabel:l}=s(i,n,r),u=new Map;r.forEach(e=>u.set(e.class_id,e));let d=new Map;a.filter(e=>e.date===t).forEach(e=>d.set(Number(e.student_id),e));let f=0,p=0,m=0,h=0,g=0,_=c.map(e=>{let t=o?.[e.student_id],n=d.get(Number(e.student_id)),r=t?.status||n?.status||`unmarked`,i=t?.remarks??n?.remarks??``;r===`present`?f++:r===`absent`?p++:r===`late`?m++:r===`excused`?h++:g++;let a=e.class_id?u.get(e.class_id):void 0,s=a?`${a.class_name}${a.section?` (${a.section})`:``}`:`${e.class_name||``} ${e.section?`(${e.section})`:``}`.trim()||`Unassigned`;return{student_id:e.student_id,admission_no:e.admission_no||``,full_name:`${e.first_name} ${e.last_name}`.trim(),gender:e.gender||``,class_label:s,status:r,remarks:i}}),v=f+p+m+h,y=v>0?Math.round((f+m)/v*100):0;return{date:t,classLabel:l,totalStudents:_.length,present:f,absent:p,late:m,excused:h,unmarked:g,attendanceRatePct:y,rows:_}}function d(r){let{summary:i,schoolName:a=e.getSystemInfo().school_name,term:o=e.getCurrentTerm()}=r,s=[[`DAILY STUDENT ATTENDANCE SUMMARY REPORT`],[`School`,a,`Date`,i.date],[`Class / Scope`,i.classLabel,`Academic Term`,o],[`Total Learners`,i.totalStudents,`Present`,i.present,`Absent`,i.absent,`Late`,i.late,`Excused`,i.excused,`Unmarked`,i.unmarked,`Attendance Rate %`,`${i.attendanceRatePct}%`],[],[`#`,`Admission No`,`Learner Full Name`,`Gender`,`Class`,`Date`,`Status`,`Remarks / Excuse`],...i.rows.map((e,t)=>[t+1,e.admission_no,e.full_name,e.gender,e.class_label,i.date,e.status.toUpperCase(),e.remarks])],c=`Daily_Attendance_Summary_${n(i.classLabel)}_${n(i.date)}.csv`;return t(c,s),{filename:c,rowCount:i.rows.length}}async function f(t){let{summary:a,systemInfo:s=e.getSystemInfo(),term:u=e.getCurrentTerm()}=t,d=o(a.rows,25,32),f=`
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Learners</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${a.totalStudents}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${a.present}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${a.absent}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${a.late}</div>
        </td>
        <td style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#1e40af;">Excused</div>
          <div style="font-size:15px;font-weight:800;color:#1d4ed8;margin-top:2px;">${a.excused}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Rate %</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${a.attendanceRatePct}%</div>
        </td>
      </tr>
    </table>
  `,p=0,m=d.map((e,t)=>{let n=`
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9.5px; text-transform: uppercase;">
            <th style="width: 34px; padding: 7px 6px; text-align: center;">#</th>
            <th style="width: 96px; padding: 7px 8px; text-align: left;">Admission No</th>
            <th style="width: 180px; padding: 7px 8px; text-align: left;">Learner Full Name</th>
            <th style="width: 130px; padding: 7px 8px; text-align: left;">Class</th>
            <th style="width: 82px; padding: 7px 8px; text-align: center;">Status</th>
            <th style="padding: 7px 8px; text-align: left;">Remarks / Excuse</th>
          </tr>
        </thead>
        <tbody>${e.length===0?`<tr><td colspan="6" style="padding: 18px; text-align: center; color: #64748b; font-size: 11px;">No learners found for this selection.</td></tr>`:e.map(e=>(p++,`
                <tr style="background:${p%2==0?`#f8fafc`:`#ffffff`}; border-bottom:1px solid #e2e8f0;">
                  <td style="padding:6px 8px;font-size:10px;color:#64748b;text-align:center;">${p}</td>
                  <td style="padding:6px 8px;font-size:10px;font-family:monospace;color:#334155;">${i(e.admission_no)}</td>
                  <td style="padding:6px 8px;font-size:10.5px;font-weight:700;color:#0f172a;">${i(e.full_name)}</td>
                  <td style="padding:6px 8px;font-size:10px;color:#334155;">${i(e.class_label)}</td>
                  <td style="padding:6px 8px;text-align:center;">${l(e.status)}</td>
                  <td style="padding:6px 8px;font-size:10px;color:#475569;">${i(e.remarks||`—`)}</td>
                </tr>
              `)).join(``)}</tbody>
      </table>
    `;return c({systemInfo:s,reportTitle:`Daily Student Attendance Summary Report`,reportSubtitle:`Official Roll Call Register for ${a.date}`,metaPairs:[{label:`Register Date`,value:a.date},{label:`Class / Scope`,value:a.classLabel},{label:`Academic Term`,value:u},{label:`Marked / Total`,value:`${a.totalStudents-a.unmarked} / ${a.totalStudents}`}],kpiBoxesHtml:t===0?f:``,bodyHtml:n,pageNumber:t+1,totalPages:d.length,showSignatures:t===d.length-1})}),h=`Daily_Attendance_Summary_${n(a.classLabel)}_${n(a.date)}.pdf`,{downloadHtmlReportCardsAsPdf:g}=await r(async()=>{let{downloadHtmlReportCardsAsPdf:e}=await import(`./pdfGenerator-DS6VnGme.js`).then(e=>e.r);return{downloadHtmlReportCardsAsPdf:e}},__vite__mapDeps([0,1,2]));return await g(m,h,void 0,8),{filename:h,pageCount:m.length}}function p(e){let{month:t,classId:n,classes:r,students:i,attendanceRecords:o}=e,{scopedStudents:c,classLabel:l}=s(i,n,r),u=new Map;r.forEach(e=>u.set(e.class_id,e));let d=new Set(c.map(e=>Number(e.student_id))),f=o.filter(e=>e.date.startsWith(t)&&d.has(Number(e.student_id))),p=Array.from(new Set(f.map(e=>e.date))).sort(),m=new Map;f.forEach(e=>{let t=Number(e.student_id),n=m.get(t);n?n.push(e):m.set(t,[e])});let h=0,g=0,_=0,v=0,y=new Map,b=c.map(e=>{let t=m.get(Number(e.student_id))||[],n=new Map;t.forEach(e=>n.set(e.date,e.status));let r=0,i=0,a=0,o=0,s={};n.forEach((e,t)=>{s[t]=function(e){switch(e){case`present`:return`P`;case`absent`:return`A`;case`late`:return`L`;case`excused`:return`E`;default:return`-`}}(e),e===`present`?r++:e===`absent`?i++:e===`late`?a++:e===`excused`&&o++});let c=n.size,l=c>0?Math.round((r+a)/c*100):null;h+=r,g+=i,_+=a,v+=o;let d=e.class_id?u.get(e.class_id):void 0,f=d?`${d.class_name}${d.section?` (${d.section})`:``}`:`${e.class_name||``} ${e.section?`(${e.section})`:``}`.trim()||`Unassigned`,p=y.get(f)||{learners:0,p:0,a:0,l:0,e:0};return p.learners++,p.p+=r,p.a+=i,p.l+=a,p.e+=o,y.set(f,p),{student_id:e.student_id,admission_no:e.admission_no||``,full_name:`${e.first_name} ${e.last_name}`.trim(),gender:e.gender||``,class_label:f,present:r,absent:i,late:a,excused:o,daysLogged:c,attendanceRatePct:l,dailyCodes:s}}),x=h+g+_+v,S=x>0?Math.round((h+_)/x*100):null,C=Array.from(y.entries()).map(([e,t])=>{let n=t.p+t.a+t.l+t.e;return{classLabel:e,learnersCount:t.learners,present:t.p,absent:t.a,late:t.l,excused:t.e,ratePct:n>0?Math.round((t.p+t.l)/n*100):null}});return{month:t,monthLabel:a(t),classLabel:l,recordedDates:p,totalStudents:b.length,recordedDaysCount:p.length,totalPresent:h,totalAbsent:g,totalLate:_,totalExcused:v,totalEntries:x,overallRatePct:S,rows:b,classBreakdown:C}}function m(r){let{summary:i,schoolName:a=e.getSystemInfo().school_name,term:o=e.getCurrentTerm()}=r,s=[[`MONTHLY STUDENT ATTENDANCE SUMMARY REPORT`],[`School`,a,`Month`,`${i.monthLabel} (${i.month})`],[`Class / Scope`,i.classLabel,`Academic Term`,o],[`Total Learners`,i.totalStudents,`Days Recorded`,i.recordedDaysCount,`Total Present`,i.totalPresent,`Total Absent`,i.totalAbsent,`Total Late`,i.totalLate,`Total Excused`,i.totalExcused,`Monthly Attendance Rate %`,i.overallRatePct===null?`No Logs`:`${i.overallRatePct}%`],[],[`#`,`Admission No`,`Learner Full Name`,`Gender`,`Class`,`Present`,`Absent`,`Late`,`Excused`,`Days Logged`,`Attendance Rate %`,...i.recordedDates],...i.rows.map((e,t)=>[t+1,e.admission_no,e.full_name,e.gender,e.class_label,e.present,e.absent,e.late,e.excused,e.daysLogged,e.attendanceRatePct===null?`—`:`${e.attendanceRatePct}%`,...i.recordedDates.map(t=>e.dailyCodes[t]||`-`)])],c=`Monthly_Attendance_Summary_${n(i.classLabel)}_${n(i.month)}.csv`;return t(c,s),{filename:c,rowCount:i.rows.length}}async function h(t){let{summary:a,systemInfo:s=e.getSystemInfo(),term:l=e.getCurrentTerm()}=t,u=o(a.rows,23,30),d=`
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Learners</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${a.totalStudents}</div>
        </td>
        <td style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Days Logged</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${a.recordedDaysCount}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present Marks</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${a.totalPresent}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent Marks</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${a.totalAbsent}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late / Excused</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${a.totalLate+a.totalExcused}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Monthly Rate</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${a.overallRatePct===null?`—`:`${a.overallRatePct}%`}</div>
        </td>
      </tr>
    </table>
  `,f=0,p=u.map((e,t)=>{let n=`
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 30px; padding: 7px 5px; text-align: center;">#</th>
            <th style="width: 84px; padding: 7px 6px; text-align: left;">Admission</th>
            <th style="width: 162px; padding: 7px 6px; text-align: left;">Learner Full Name</th>
            <th style="width: 112px; padding: 7px 6px; text-align: left;">Class</th>
            <th style="width: 52px; padding: 7px 6px; text-align: right;">Present</th>
            <th style="width: 50px; padding: 7px 6px; text-align: right;">Absent</th>
            <th style="width: 44px; padding: 7px 6px; text-align: right;">Late</th>
            <th style="width: 54px; padding: 7px 6px; text-align: right;">Excused</th>
            <th style="width: 52px; padding: 7px 6px; text-align: right;">Logged</th>
            <th style="width: 54px; padding: 7px 6px; text-align: right;">Rate %</th>
          </tr>
        </thead>
        <tbody>${e.length===0?`<tr><td colspan="9" style="padding: 18px; text-align: center; color: #64748b; font-size: 11px;">No learners found for this selection.</td></tr>`:e.map(e=>{f++;let t=f%2==0?`#f8fafc`:`#ffffff`,n=e.attendanceRatePct===null?`#64748b`:e.attendanceRatePct>=85?`#15803d`:e.attendanceRatePct>=70?`#b45309`:`#be123c`;return`
                <tr style="background:${t}; border-bottom:1px solid #e2e8f0;">
                  <td style="padding:5.5px 6px;font-size:10px;color:#64748b;text-align:center;">${f}</td>
                  <td style="padding:5.5px 6px;font-size:10px;font-family:monospace;color:#334155;">${i(e.admission_no)}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${i(e.full_name)}</td>
                  <td style="padding:5.5px 6px;font-size:9.5px;color:#334155;">${i(e.class_label)}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#047857;text-align:right;font-family:monospace;">${e.present}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#be123c;text-align:right;font-family:monospace;">${e.absent}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#b45309;text-align:right;font-family:monospace;">${e.late}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#1d4ed8;text-align:right;font-family:monospace;">${e.excused}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;text-align:right;font-family:monospace;">${e.daysLogged}</td>
                  <td style="padding:5.5px 6px;font-size:10.5px;font-weight:800;color:${n};text-align:right;font-family:monospace;">${e.attendanceRatePct===null?`—`:`${e.attendanceRatePct}%`}</td>
                </tr>
              `}).join(``)}</tbody>
      </table>
      ${t===u.length-1&&a.classBreakdown.length>1?`
        <div style="margin-top: 14px;">
          <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; color: #334155; margin-bottom: 5px;">Class-by-Class Monthly Totals</div>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1;">
            <thead>
              <tr style="background: #f1f5f9; color: #334155; font-size: 9px; text-transform: uppercase;">
                <th style="padding: 5px 8px; text-align: left;">Class</th>
                <th style="padding: 5px 8px; text-align: right;">Learners</th>
                <th style="padding: 5px 8px; text-align: right;">Present</th>
                <th style="padding: 5px 8px; text-align: right;">Absent</th>
                <th style="padding: 5px 8px; text-align: right;">Late</th>
                <th style="padding: 5px 8px; text-align: right;">Excused</th>
                <th style="padding: 5px 8px; text-align: right;">Rate %</th>
              </tr>
            </thead>
            <tbody>
              ${a.classBreakdown.map(e=>`
                <tr style="border-top: 1px solid #e2e8f0; font-size: 10px;">
                  <td style="padding: 4.5px 8px; font-weight: 700;">${i(e.classLabel)}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace;">${e.learnersCount}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #047857;">${e.present}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #be123c;">${e.absent}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #b45309;">${e.late}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; color: #1d4ed8;">${e.excused}</td>
                  <td style="padding: 4.5px 8px; text-align: right; font-family: monospace; font-weight: 700;">${e.ratePct===null?`—`:`${e.ratePct}%`}</td>
                </tr>`).join(``)}
            </tbody>
          </table>
        </div>`:``}
    `;return c({systemInfo:s,reportTitle:`Monthly Student Attendance Summary Report`,reportSubtitle:`Cumulative Attendance Analytics for ${a.monthLabel}`,metaPairs:[{label:`Reporting Month`,value:`${a.monthLabel} (${a.month})`},{label:`Class / Scope`,value:a.classLabel},{label:`Academic Term`,value:l},{label:`Sessions Recorded`,value:`${a.recordedDaysCount} day(s)`}],kpiBoxesHtml:t===0?d:``,bodyHtml:n,pageNumber:t+1,totalPages:u.length,showSignatures:t===u.length-1})}),m=`Monthly_Attendance_Summary_${n(a.classLabel)}_${n(a.month)}.pdf`,{downloadHtmlReportCardsAsPdf:h}=await r(async()=>{let{downloadHtmlReportCardsAsPdf:e}=await import(`./pdfGenerator-DS6VnGme.js`).then(e=>e.r);return{downloadHtmlReportCardsAsPdf:e}},__vite__mapDeps([0,1,2]));return await h(p,m,void 0,8),{filename:m,pageCount:p.length}}function g(r){let{date:i,rows:a,schoolName:o=e.getSystemInfo().school_name}=r,s=a.filter(e=>e.status===`present`).length,c=a.filter(e=>e.status===`late`).length,l=a.filter(e=>e.status===`half_day`).length,u=a.filter(e=>e.status===`on_leave`).length,d=a.filter(e=>e.status===`absent`).length,f=[[`DAILY STAFF ATTENDANCE SUMMARY REPORT`],[`School`,o,`Date`,i],[`Total Staff`,a.length,`Present`,s,`Late`,c,`Half Day`,l,`On Leave`,u,`Absent`,d],[],[`#`,`Employee Code`,`Employee Name`,`Category`,`Department`,`Status`,`Check-In`,`Check-Out`,`Remarks`],...a.map((e,t)=>[t+1,e.employee.employee_code,`${e.employee.first_name} ${e.employee.last_name}`.trim(),e.employee.staff_category||``,e.employee.department_name||`Unassigned`,e.status.toUpperCase(),e.status===`absent`||e.status===`on_leave`?``:e.check_in_time,e.status===`absent`||e.status===`on_leave`?``:e.check_out_time,e.remarks])],p=`Daily_Staff_Attendance_Summary_${n(i)}.csv`;return t(p,f),{filename:p,rowCount:a.length}}async function _(t){let{date:a,rows:s,systemInfo:u=e.getSystemInfo()}=t,d=s.filter(e=>e.status===`present`).length,f=s.filter(e=>e.status===`late`).length,p=s.filter(e=>e.status===`half_day`).length,m=s.filter(e=>e.status===`on_leave`).length,h=s.filter(e=>e.status===`absent`).length,g=o(s,25,32),_=`
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Staff</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${s.length}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${d}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${f}</div>
        </td>
        <td style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#3730a3;">Half Day</div>
          <div style="font-size:15px;font-weight:800;color:#4338ca;margin-top:2px;">${p}</div>
        </td>
        <td style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#6b21a8;">On Leave</div>
          <div style="font-size:15px;font-weight:800;color:#7e22ce;margin-top:2px;">${m}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${h}</div>
        </td>
      </tr>
    </table>
  `,v=0,y=g.map((e,t)=>{let n=`
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 30px; padding: 7px 5px; text-align: center;">#</th>
            <th style="width: 76px; padding: 7px 6px; text-align: left;">Code</th>
            <th style="width: 150px; padding: 7px 6px; text-align: left;">Staff Member</th>
            <th style="width: 112px; padding: 7px 6px; text-align: left;">Department</th>
            <th style="width: 78px; padding: 7px 6px; text-align: center;">Status</th>
            <th style="width: 62px; padding: 7px 6px; text-align: center;">In</th>
            <th style="width: 62px; padding: 7px 6px; text-align: center;">Out</th>
            <th style="padding: 7px 6px; text-align: left;">Remarks</th>
          </tr>
        </thead>
        <tbody>${e.map(e=>{v++;let t=v%2==0?`#f8fafc`:`#ffffff`,n=e.status!==`absent`&&e.status!==`on_leave`;return`
          <tr style="background:${t};border-bottom:1px solid #e2e8f0;">
            <td style="padding:6px 6px;font-size:10px;color:#64748b;text-align:center;">${v}</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;color:#334155;">${i(e.employee.employee_code)}</td>
            <td style="padding:6px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${i(`${e.employee.first_name} ${e.employee.last_name}`.trim())}</td>
            <td style="padding:6px 6px;font-size:10px;color:#334155;">${i(e.employee.department_name||`Unassigned`)}</td>
            <td style="padding:6px 6px;text-align:center;">${l(e.status)}</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;text-align:center;">${n?i(e.check_in_time||`—`):`—`}</td>
            <td style="padding:6px 6px;font-size:10px;font-family:monospace;text-align:center;">${n?i(e.check_out_time||`—`):`—`}</td>
            <td style="padding:6px 6px;font-size:10px;color:#475569;">${i(e.remarks||`—`)}</td>
          </tr>
        `}).join(``)}</tbody>
      </table>
    `;return c({systemInfo:u,reportTitle:`Daily Staff Attendance Summary Report`,reportSubtitle:`Human Resource Roll Call for ${a}`,metaPairs:[{label:`Roll Call Date`,value:a},{label:`Total Staff`,value:String(s.length)},{label:`Present + Late`,value:`${d+f}`}],kpiBoxesHtml:t===0?_:``,bodyHtml:n,pageNumber:t+1,totalPages:g.length,showSignatures:t===g.length-1})}),b=`Daily_Staff_Attendance_Summary_${n(a)}.pdf`,{downloadHtmlReportCardsAsPdf:x}=await r(async()=>{let{downloadHtmlReportCardsAsPdf:e}=await import(`./pdfGenerator-DS6VnGme.js`).then(e=>e.r);return{downloadHtmlReportCardsAsPdf:e}},__vite__mapDeps([0,1,2]));return await x(y,b,void 0,8),{filename:b,pageCount:y.length}}function v(r){let{month:i,summaries:o,records:s=[],schoolName:c=e.getSystemInfo().school_name}=r,l=a(i),u=Array.from(new Set(s.filter(e=>e.date.startsWith(i)).map(e=>e.date))).sort(),d=new Map;s.filter(e=>e.date.startsWith(i)).forEach(e=>d.set(`${e.employee_id}__${e.date}`,e.status));let f={present:`P`,late:`L`,half_day:`H`,on_leave:`LV`,absent:`A`},p=o.reduce((e,t)=>e+t.present,0),m=o.reduce((e,t)=>e+t.late,0),h=o.reduce((e,t)=>e+t.absent,0),g=[[`MONTHLY STAFF ATTENDANCE SUMMARY REPORT`],[`School`,c,`Month`,`${l} (${i})`],[`Total Staff`,o.length,`Days Recorded`,u.length,`Total Present`,p,`Total Late`,m,`Total Absent`,h],[],[`#`,`Employee Code`,`Employee Name`,`Department`,`Present`,`Late`,`Half Day`,`On Leave`,`Absent`,`Days Logged`,`Rate %`,...u],...o.map((e,t)=>{let n=e.total>0?`${Math.round((e.present+e.late+e.half_day*.5)/e.total*100)}%`:`—`;return[t+1,e.employee.employee_code,`${e.employee.first_name} ${e.employee.last_name}`.trim(),e.employee.department_name||`Unassigned`,e.present,e.late,e.half_day,e.on_leave,e.absent,e.total,n,...u.map(t=>{let n=d.get(`${e.employee.employee_id}__${t}`);return n?f[n]:`-`})]})],_=`Monthly_Staff_Attendance_Summary_${n(i)}.csv`;return t(_,g),{filename:_,rowCount:o.length}}async function y(t){let{month:s,summaries:l,systemInfo:u=e.getSystemInfo()}=t,d=a(s),f=l.reduce((e,t)=>e+t.present,0),p=l.reduce((e,t)=>e+t.late,0),m=l.reduce((e,t)=>e+t.on_leave,0),h=l.reduce((e,t)=>e+t.absent,0),g=l.reduce((e,t)=>e+t.total,0),_=g>0?Math.round((f+p)/g*100):null,v=o(l,24,30),y=`
    <table style="width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; table-layout: fixed;">
      <tr>
        <td style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#475569;">Staff</div>
          <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${l.length}</div>
        </td>
        <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#065f46;">Present</div>
          <div style="font-size:15px;font-weight:800;color:#047857;margin-top:2px;">${f}</div>
        </td>
        <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#92400e;">Late</div>
          <div style="font-size:15px;font-weight:800;color:#b45309;margin-top:2px;">${p}</div>
        </td>
        <td style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#6b21a8;">On Leave</div>
          <div style="font-size:15px;font-weight:800;color:#7e22ce;margin-top:2px;">${m}</div>
        </td>
        <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#9f1239;">Absent</div>
          <div style="font-size:15px;font-weight:800;color:#be123c;margin-top:2px;">${h}</div>
        </td>
        <td style="background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:7px 9px;">
          <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;color:#166534;">Rate %</div>
          <div style="font-size:15px;font-weight:800;color:#198A00;margin-top:2px;">${_===null?`—`:`${_}%`}</div>
        </td>
      </tr>
    </table>
  `,b=0,x=v.map((e,t)=>{let n=`
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed;">
        <thead>
          <tr style="background: #0f172a; color: #ffffff; font-size: 9px; text-transform: uppercase;">
            <th style="width: 28px; padding: 7px 4px; text-align: center;">#</th>
            <th style="width: 72px; padding: 7px 6px; text-align: left;">Code</th>
            <th style="width: 146px; padding: 7px 6px; text-align: left;">Staff Member</th>
            <th style="width: 102px; padding: 7px 6px; text-align: left;">Department</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Present</th>
            <th style="width: 42px; padding: 7px 5px; text-align: right;">Late</th>
            <th style="width: 46px; padding: 7px 5px; text-align: right;">Half</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Leave</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Absent</th>
            <th style="width: 48px; padding: 7px 5px; text-align: right;">Logged</th>
            <th style="width: 50px; padding: 7px 5px; text-align: right;">Rate %</th>
          </tr>
        </thead>
        <tbody>${e.map(e=>{b++;let t=b%2==0?`#f8fafc`:`#ffffff`,n=e.total>0?Math.round((e.present+e.late)/e.total*100):null;return`
          <tr style="background:${t};border-bottom:1px solid #e2e8f0;">
            <td style="padding:5.5px 6px;font-size:10px;color:#64748b;text-align:center;">${b}</td>
            <td style="padding:5.5px 6px;font-size:10px;font-family:monospace;color:#334155;">${i(e.employee.employee_code)}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;">${i(`${e.employee.first_name} ${e.employee.last_name}`.trim())}</td>
            <td style="padding:5.5px 6px;font-size:9.5px;color:#334155;">${i(e.employee.department_name||`Unassigned`)}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#047857;text-align:right;font-family:monospace;">${e.present}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#b45309;text-align:right;font-family:monospace;">${e.late}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;color:#334155;text-align:right;font-family:monospace;">${e.half_day}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;color:#6b21a8;text-align:right;font-family:monospace;">${e.on_leave}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#be123c;text-align:right;font-family:monospace;">${e.absent}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:700;color:#0f172a;text-align:right;font-family:monospace;">${e.total}</td>
            <td style="padding:5.5px 6px;font-size:10.5px;font-weight:800;color:#198A00;text-align:right;font-family:monospace;">${n===null?`—`:`${n}%`}</td>
          </tr>
        `}).join(``)}</tbody>
      </table>
    `;return c({systemInfo:u,reportTitle:`Monthly Staff Attendance Summary Report`,reportSubtitle:`Human Resource Monthly Roll Call Summary · ${d}`,metaPairs:[{label:`Reporting Month`,value:`${d} (${s})`},{label:`Staff Count`,value:String(l.length)},{label:`Total Logs`,value:String(g)}],kpiBoxesHtml:t===0?y:``,bodyHtml:n,pageNumber:t+1,totalPages:v.length,showSignatures:t===v.length-1})}),S=`Monthly_Staff_Attendance_Summary_${n(s)}.pdf`,{downloadHtmlReportCardsAsPdf:C}=await r(async()=>{let{downloadHtmlReportCardsAsPdf:e}=await import(`./pdfGenerator-DS6VnGme.js`).then(e=>e.r);return{downloadHtmlReportCardsAsPdf:e}},__vite__mapDeps([0,1,2]));return await C(x,S,void 0,8),{filename:S,pageCount:x.length}}export{v as a,f as c,_ as i,m as l,p as n,y as o,g as r,d as s,u as t,h as u};