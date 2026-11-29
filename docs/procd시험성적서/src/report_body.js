// 시험성적서 본문 (결과 기록 전용). build.js 에서 MODE=tr 일 때 호출.
module.exports = function (X) {
  const { C, CATS, h1, h2, h3, p, r, grid, table, cell, label, bullet, gap, W, LIGHT, GRAY, CLSFILL, SETUP, AlignmentType, TableRow, Paragraph, HeadingLevel, WidthType, Table } = X;
  const TPV = process.env.TPVER || 'v1.0'; const ROUND = process.env.ROUND || '261127'; const TRNO = process.env.TRNO || 'BPI-R4P4E-PROCD-TR-001';
  const TP = `01-BPI-R4Pro-4E_procd_기능시험절차서_${TPV} (BPI-R4P4E-PROCD-TP-001 ${TPV})`;
  let RES = {}; try { RES = JSON.parse(require('fs').readFileSync(process.env.RES || './results.json', 'utf8')); } catch (e) {}
  const INFO = RES._info || {};
  const ck = (opts, sel) => opts.map(o => (o === sel ? '■ ' : '☐ ') + o).join('    ');
  const ALL = CATS.flatMap(c => c.items.map(it => ({ ...it, cat: c.cat, catName: c.name })));
  const blank = n => Array.from({ length: n }, () => new Paragraph({ children: [r(' ')] }));
  const kvt = (rows, lw = 2400) => table([lw, W - lw], rows.map(([k, v]) => new TableRow({ cantSplit: true, children: [cell(k, { w: lw, fill: LIGHT, bold: true }), cell(v === undefined ? ' ' : v, { w: W - lw })] })));

  // 표지
  C.push(gap(1800));
  C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [r('BPI-R4 Pro 4E (MT7988A) OpenWrt 24.10', { size: 28 })] }));
  C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [r('procd 기능 시험성적서', { size: 48, bold: true })] }));
  C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1200 }, children: [r(`(시험 결과 기록, 시험 회차 ${ROUND})`, { size: 28 })] }));
  const cw = [2600, 5000];
  C.push(new Table({ alignment: AlignmentType.CENTER, width: { size: 7600, type: WidthType.DXA }, columnWidths: cw, rows: [
    ['문서 번호', TRNO], ['시험 회차', `${ROUND} (2026-11-27 작성)`], ['참조 절차서', TP],
    ['대상 소프트웨어', 'procd 2024.12.22 (커밋 42d39376)'], ['대상 보드', 'Banana Pi BPI-R4 Pro 4E (MediaTek MT7988A)'],
    ['시험 항목 수', `14개 분류, ${ALL.length}개`], ['작성', '박채민 (양식 작성: Claude)'],
  ].map(([k, v]) => new TableRow({ children: [cell(k, { w: cw[0], fill: LIGHT, bold: true }), cell(v, { w: cw[1] })] })) }));
  C.push(gap(600));
  const sg = [1500, 2033, 2033, 2034];
  C.push(new Table({ alignment: AlignmentType.CENTER, width: { size: 7600, type: WidthType.DXA }, columnWidths: sg, rows: [
    new TableRow({ children: ['구분', '시험', '검토', '승인'].map((t, i) => cell(t, { w: sg[i], fill: GRAY, bold: true, align: AlignmentType.CENTER })) }),
    new TableRow({ height: { value: 900, rule: 'atLeast' }, children: ['서명', '', '', ''].map((t, i) => cell(t, { w: sg[i] })) }),
    new TableRow({ children: ['일자', '', '', ''].map((t, i) => cell(t, { w: sg[i] })) }),
  ] }));

  // 1. 시험 개요
  C.push(h1('1. 시험 개요'));
  C.push(h2('1.1 목적'));
  C.push(p(`이 문서는 ${TP} 의 절차대로 procd 기능을 시험한 결과를 기록하는 시험성적서이다. 시험 방법, 구성도, 입력 명령, 확인할 화면은 절차서를 따르며 이 문서에는 다시 적지 않는다. 시험 번호, 목표 지표, 합격 판정 기준은 절차서와 같다.`));
  C.push(h2('1.2 시험 대상 기록'));
  C.push(p('시험 시작 전에 보드에서 아래 명령으로 확인해 적는다.', { run: { size: 18 } }));
  C.push(kvt([
    ['보드 일련번호 / 표기', INFO.serial || ''],
    ['펌웨어 release', INFO.release || '(ubus call system board → release.version / revision)'],
    ['커널 버전', INFO.kernel || '(uname -r)'],
    ['procd 패키지 버전', INFO.procd || '(opkg list-installed | grep -E "^procd|^uxc")'],
    ['선택 패키지 설치 여부', INFO.optpkg || '☐ procd-ujail   ☐ procd-seccomp   ☐ uxc   ☐ 없음'],
    ['부팅 장치', INFO.boot || '☐ eMMC   ☐ microSD   ☐ SPI-NAND'],
  ]));
  C.push(h2('1.3 시험 환경 기록'));
  C.push(kvt([
    ['시험 기간', INFO.period || '2026 .    .    ~ 2026 .    .'],
    ['시험 장소', INFO.place || ''],
    ['시험자', INFO.tester || ''],
    ['시험 PC / OS', INFO.pc || ''],
    ['콘솔 프로그램 / 설정', INFO.console || '☐ Tera Term  ☐ PuTTY   속도:          (기본 115200 8N1)'],
    ['USB-TTL 변환기', INFO.uart || ''],
    ['보드 LAN 주소 / PC 주소', INFO.lan || '        /        (기본 192.168.1.1 / 192.168.1.10)'],
    ['USB 메모리 (6-2, 6-3)', INFO.usb || ''],
    ['시험 이미지 (11장)', INFO.image || '(파일명, 빌드 일자)'],
  ]));
  C.push(h2('1.4 판정 표기'));
  C.push(grid(['판정', '기준 (절차서 3.2)'], [1700, W - 1700], [
    ['합격', '합격 판정 기준을 모두 만족'],
    ['불합격', '하나라도 만족하지 않음. 5장 결함 기록표에 결함 번호를 붙이고, 8장에 대처방안을 적는다'],
    ['보류', '시험 환경 문제로 판정 불가. 사유를 비고에 적고, 8장에 대처방안과 재시험 계획을 적는다'],
    ['해당 없음', '이미지에 기능·패키지가 없음. 근거를 비고에 적는다'],
  ]));
  if (RES._info) C.push(p(RES._legend || '이번 회차(261127)는 보드에 SSH 로 접속해 비파괴 항목만 실제로 수행했다. 제목 끝의 [실측] 은 보드에서 실제로 시험한 결과, [예상] 은 수행하지 않고 절차서·해설 문서를 근거로 적은 예상 결과다. [예상] 항목은 판정 집계에서 "미수행" 으로 센다.', { run: { size: 18, bold: true } }));
  C.push(p('☐ 는 ■ 또는 ☑ 로 바꾸어 표시한다. 각 항목의 "기준 충족" 칸은 합격 판정 기준 한 줄마다 따로 표시한다.', { run: { size: 18 } }));

  // 2. 총괄표
  C.push(h1('2. 시험 결과 총괄표'));
  C.push(grid(['번호', '시험 항목', '시험 분류', '판정', '결함 번호', '비고'], [700, 3700, 1138, 1300, 1100, 1700],
    ALL.map(it => { const x = RES[it.id] || {}; return [it.id, it.t, it.cls, x.kind === '예상' ? `미수행\n(예상: ${x.exp})` : (x.v || ''), x.defect || '', x.kind === '예상' ? '' : (x.sumnote || '')]; }), { align: [AlignmentType.CENTER, null, AlignmentType.CENTER] }));

  // 3. 항목별 결과
  C.push(h1('3. 항목별 시험 결과'));
  C.push(p('항목마다 목표 지표별 측정값과 합격 판정 기준별 충족 여부를 적는다. 절차와 확인할 화면은 참조 절차서 6장의 같은 번호 항목을 본다.'));
  CATS.forEach((c, ci) => {
    C.push(new Paragraph({ heading: HeadingLevel.HEADING_2, pageBreakBefore: ci > 0, children: [r(`3.${c.cat}  분류 ${c.cat}. ${c.name}`)] }));
    c.items.forEach(it => {
      const x = RES[it.id] || {};
      C.push(h3(`시험 ${it.id}  ${it.t}` + (it.cls === '파괴적' ? '  [파괴적 시험]' : '') + (x.kind ? `  [${x.kind}]` : '')));
      const w3 = [700, 5200, W - 5900];
      const head = (t, fill) => new TableRow({ tableHeader: false, children: [cell(t, { w: W, span: 3, fill: fill || GRAY, bold: true })] });
      const rows = [];
      rows.push(new TableRow({ children: [cell('분류', { w: w3[0], fill: LIGHT, bold: true }), cell(`${it.cls}  /  ${SETUP[it.setup]}`, { w: w3[1] + w3[2], span: 2, fill: CLSFILL[it.cls] })] }));
      if (it.backup || it.cls === '파괴적') rows.push(new TableRow({ children: [cell('사전', { w: w3[0], fill: LIGHT, bold: true }), cell(x.backup || '☐ 절차서 4장 백업 완료 (B-1 ☐  B-2 ☐  B-3 ☐  B-4 ☐)    백업 파일명:', { w: w3[1] + w3[2], span: 2 })] }));
      rows.push(head('목표 지표와 측정값'));
      it.metric.forEach((m, i) => rows.push(new TableRow({ cantSplit: true, children: [cell(String(i + 1), { w: w3[0], align: AlignmentType.CENTER }), cell(m, { w: w3[1] }), cell((x.m && x.m[i]) || ' ', { w: w3[2] })] })));
      rows.push(head('합격 판정 기준과 충족 여부'));
      it.pass.forEach((m, i) => rows.push(new TableRow({ cantSplit: true, children: [cell(String(i + 1), { w: w3[0], align: AlignmentType.CENTER }), cell(m, { w: w3[1] }), cell(x.p && x.p[i] ? ck(['충족', '미충족', '미확인'], x.p[i]) : '☐ 충족   ☐ 미충족', { w: w3[2], align: AlignmentType.CENTER })] })));
      rows.push(head('결과'));
      const kv = (k, v) => new TableRow({ cantSplit: true, children: [cell(k, { w: w3[0] + 1700, span: 2, fill: LIGHT, bold: true }), cell(v, { w: w3[1] - 1700 + w3[2] })] });
      // span 2 를 쓰려면 폭을 맞춰야 하므로 별도 표로 만든다
      C.push(table(w3, rows));
      const rw = [2400, W - 2400];
      const rk = (k, v) => new TableRow({ cantSplit: true, children: [cell(k, { w: rw[0], fill: LIGHT, bold: true }), cell(v, { w: rw[1] })] });
      const rr = [
        rk('관찰 내용 (화면 핵심 줄)', x.obs || blank(2)),
        rk('판정', x.kind === '예상' ? `미수행 — 예상 결과: ${x.exp}  [예상, 실측 아님]` : x.v ? ck(['합격', '불합격', '보류', '해당 없음'], x.v) + (x.kind ? `    [${x.kind}]` : '') : '☐ 합격    ☐ 불합격    ☐ 보류    ☐ 해당 없음'),
        rk('시험 일시 / 시험자', x.when || '2026 .    .        :        /'),
        rk('로그 파일명', x.log || ' '),
      ];
      if (it.restore || it.cls === '설정 변경') rr.push(rk('원상 복구', x.restore || '☐ 완료   ☐ 해당 없음   (절차서의 원상 복구/복구 방법)'));
      rr.push(rk('결함 번호 / 비고', x.note || ' '));
      C.push(table(rw, rr));
      C.push(gap(160));
    });
  });

  // 4. 요약
  C.push(h1('4. 분류별 결과 요약'));
  C.push(grid(['분류', '항목 수', '합격', '불합격', '보류', '해당 없음', '미수행(예상)'], [3238, 900, 900, 1000, 900, 1100, 1600],
    (() => { const cnt = its => { const k = v => its.filter(i => (RES[i.id] || {}).kind === '실측' && RES[i.id].v === v).length; const e = its.filter(i => (RES[i.id] || {}).kind === '예상').length; return [String(its.length), ...['합격', '불합격', '보류', '해당 없음'].map(v => String(k(v))), String(e)]; };
      return CATS.map(c => [`${c.cat}. ${c.name}`, ...cnt(c.items)]).concat([['합계', ...cnt(ALL)]]); })(),
    { align: [null, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER] }));

  // 5. 결함
  C.push(h1('5. 결함 기록표'));
  C.push(p('불합격 항목마다 한 줄씩 적는다. 영향도: 높음(부팅·서비스 중단), 중간(기능 일부 불가), 낮음(우회 가능, 표시 오류). 분류 14(결함 확인 시험)의 불합격은 해설 문서가 지적한 결함이 실제로 있다는 뜻이다.'));
  C.push(grid(['결함 번호', '시험 번호', '현상', '재현 절차 / 로그', '영향도', '관련 소스(해설)', '조치'], [900, 800, 1900, 2000, 800, 1700, 1538],
    (RES._defects || []).concat(Array.from({ length: 3 }, (_, i) => [`D-${String((RES._defects || []).length + i + 1).padStart(2, '0')}`, '', '', '', '', '', '']))));

  // 6. 미수행
  C.push(h1('6. 미수행 항목'));
  C.push(p('이번 회차에서 수행하지 않은 항목과 사유를 적는다(예: 파괴적 시험 보류, 장비 없음). 절차서 7장의 미시험 항목은 원래 시험 대상이 아니므로 적지 않는다.'));
  const NR = ALL.filter(i => (RES[i.id] || {}).kind === '예상');
  C.push(grid(['시험 번호', '시험 항목', '미수행 사유', '예상 결과'], [1000, 3000, 4138, 1500], NR.length ? NR.map(i => [i.id, i.t, RES[i.id].sumnote, RES[i.id].exp]) : Array.from({ length: 6 }, () => ['', '', '', ''])));

  // 7. 첨부
  C.push(h1('7. 첨부 로그 목록'));
  C.push(p(`로그 파일은 이 문서와 같은 폴더의 logs_${ROUND} 폴더에 둔다(권장). 파일명은 "시험번호_날짜_회차.log".`));
  C.push(grid(['번호', '파일명', '시험 번호', '내용'], [800, 4000, 1400, 3438], RES._info ? RES._logs || [['1', 'logs_261127/procd_test_261127.sh', '-', '보드에서 실행한 시험 스크립트(비파괴 항목)'], ['2', 'logs_261127/procd_test_261127.log', '실측 항목 전체', 'SSH 실행 출력 631줄. "=== 시험번호" 로 구간 구분'], ['3', '', '', ''], ['4', '', '', '']] : Array.from({ length: 10 }, (_, i) => [String(i + 1), '', '', ''])));

  // 8. 대처방안
  C.push(h1('8. 불합격·보류 항목 대처방안'));
  C.push(p('불합격과 보류로 판정한 항목마다 원인(확인된 것과 추정을 구분), 대처방안, 재시험 조건을 적는다. 대처가 끝나면 다음 회차 성적서에서 같은 시험 번호로 다시 시험하고 결과를 비교한다.'));
  const ACT = RES._actions || [];
  const aw = [800, 900, 2300, 3838, 1800];
  if (ACT.length) {
    ['불합격', '보류'].forEach((v, vi) => {
      const rows = ACT.filter(a => a.v === v);
      if (!rows.length) return;
      C.push(h2(`8.${vi + 1} ${v} 항목 (${rows.length}개)`));
      C.push(grid(['시험 번호', '결함 번호', '원인', '대처방안', '재시험 조건 / 시기'], aw,
        rows.map(a => [a.id, a.defect || '-', a.cause, a.action.map((t, i) => `${i + 1}) ${t}`).join('\n'), a.retest]), { align: [AlignmentType.CENTER, AlignmentType.CENTER] }));
      C.push(gap(120));
    });
    if (RES._actsum) { C.push(h2('8.3 대처 우선순위')); RES._actsum.forEach(t => C.push(bullet(t))); }
  } else {
    C.push(grid(['시험 번호', '결함 번호', '원인', '대처방안', '재시험 조건 / 시기'], aw, Array.from({ length: 8 }, () => ['', '', '', '', ''])));
  }

  // 9. 종합 판정
  C.push(h1('9. 종합 판정'));
  C.push(kvt([
    ['전체 결과', (() => { if (!RES._info) return `총 ${ALL.length}개 중  합격     개 / 불합격     개 / 보류     개 / 해당 없음     개 / 미수행     개`; const k = v => ALL.filter(i => (RES[i.id] || {}).kind === '실측' && RES[i.id].v === v).length; return `총 ${ALL.length}개 중  합격 ${k('합격')}개 / 불합격 ${k('불합격')}개 / 보류 ${k('보류')}개 / 해당 없음 ${k('해당 없음')}개 / 미수행(예상 기재) ${ALL.filter(i => (RES[i.id] || {}).kind === '예상').length}개`; })()],
    ['파괴적 시험 수행', RES._info ? '7-4 ☐   9-4 ☐   11-3 ☐   (이번 회차 모두 미수행, 예상 결과 기재)' : '7-4 ☐   9-4 ☐   11-3 ☐'],
    ['종합 판정', RES._info ? '☐ 적합      ■ 조건부 적합 (결함 조치 후 재시험)      ☐ 부적합' : '☐ 적합      ☐ 조건부 적합 (결함 조치 후 재시험)      ☐ 부적합'],
    ['의견', RES._info ? (RES._opinion || ['이번 회차는 성적서 작성 흐름을 확인하기 위한 원격 시험이다. 비파괴 항목만 52초 동안 수행했고, 재부팅·버튼·USB·파괴적 시험은 예상 결과만 적었다.', '서비스 관리(start/stop/restart/respawn/크래시 루프/종료 승급)와 ubus system 객체는 기대대로 동작했다.', '해설에서 지적한 결함 중 D-01(설정 끝부분 변경 무시), D-02(공백 이름 스크립트), D-03(없는 pid 성공 반환)이 보드에서 확인됐다. D-04, D-05 는 원인 확인이 필요하다.', '보류 항목은 대부분 부팅 후 7시간이 지나 부팅 초기 로그가 순환된 탓이다. 다음 회차는 재부팅 직후 시리얼 콘솔 로그와 함께 수행한다.', '절차서 수정 필요: ' + (RES._procfix || []).join(' / ')]).map(t => new Paragraph({ spacing: { after: 40 }, children: [r(t, { size: 18 })] })) : blank(4)],
  ]));
  C.push(gap(300));
  C.push(grid(['구분', '성명', '서명', '일자'], [2000, 2600, 2600, 2438], [['시험자', '', '', ''], ['검토자', '', '', ''], ['승인자', '', '', '']]));
};
