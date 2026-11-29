const fs = require('fs');
const D = require('/opt/node22/lib/node_modules/docx');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle,
  ShadingType, AlignmentType, HeadingLevel, PageBreak, Footer, Header, PageNumber, TableOfContents,
  VerticalAlign, LevelFormat } = D;
const CATS = require('./items.js');
const MODE = process.argv[3] || 'tp';

const FONT = 'Malgun Gothic';
const MONO = { ascii: 'Consolas', hAnsi: 'Consolas', eastAsia: 'Malgun Gothic', cs: 'Consolas' };
const W = 9638; // A4 폭 - 여백 (1134*2)
const GRAY = 'D9D9D9', LIGHT = 'F2F2F2', CODEBG = 'F5F5F5', BLUE = 'DCE6F1';
const bd = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const BORDERS = { top: bd, bottom: bd, left: bd, right: bd };
const NOB = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NOBORDERS = { top: NOB, bottom: NOB, left: NOB, right: NOB };

const r = (t, o = {}) => new TextRun({ text: t, font: FONT, ...o });
const p = (t, o = {}) => new Paragraph({ spacing: { after: 80, line: 300 }, ...o, children: Array.isArray(t) ? t : [r(t, o.run || {})] });
const h1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r(t)] });
const h2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [r(t)] });
const h3 = (t, o = {}) => new Paragraph({ heading: HeadingLevel.HEADING_3, ...o, children: [r(t)] });
const label = t => new Paragraph({ spacing: { before: 120, after: 60 }, children: [r('■ ' + t, { bold: true, size: 20 })] });
const bullet = (t, lvl = 0) => new Paragraph({ numbering: { reference: 'bul', level: lvl }, spacing: { after: 40, line: 280 }, children: [r(t, { size: 19 })] });

function cell(content, o = {}) {
  const paras = [];
  (Array.isArray(content) ? content : [content]).forEach(c => {
    if (c instanceof Paragraph) return paras.push(c);
    String(c).split('\n').forEach(l => paras.push(new Paragraph({ alignment: o.align, spacing: { after: 20, line: 260 }, children: [r(l, { size: o.size || 18, bold: o.bold, color: o.color })] })));
  });
  return new TableCell({ borders: o.borders || BORDERS, width: { size: o.w, type: WidthType.DXA }, columnSpan: o.span,
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    verticalAlign: o.va || VerticalAlign.CENTER, margins: { top: 50, bottom: 50, left: 90, right: 90 }, children: paras });
}
function table(widths, rows) {
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows });
}
// 머리행 + 데이터 표
function grid(headers, widths, data, o = {}) {
  const rows = [new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, { w: widths[i], fill: GRAY, bold: true, align: AlignmentType.CENTER })) })];
  data.forEach(row => rows.push(new TableRow({ cantSplit: true, children: row.map((c, i) => cell(c, { w: widths[i], align: o.align && o.align[i] })) })));
  return table(widths, rows);
}
function code(text, w = W) {
  const lines = text.split('\n');
  const paras = lines.map(l => new Paragraph({ spacing: { after: 0, line: 240 }, children: [new TextRun({ text: l === '' ? ' ' : l, font: MONO, size: 16 })] }));
  return table([w], [new TableRow({ children: [new TableCell({ borders: BORDERS, width: { size: w, type: WidthType.DXA }, shading: { fill: CODEBG, type: ShadingType.CLEAR, color: 'auto' }, margins: { top: 80, bottom: 80, left: 120, right: 120 }, children: paras })] })]);
}
const gap = (n = 60) => new Paragraph({ spacing: { after: n }, children: [] });

// ───────── 구성도 (표 기반)
function box(lines, w, fill) {
  return cell(lines.map((l, i) => new Paragraph({ keepNext: true, keepLines: true, alignment: AlignmentType.CENTER, spacing: { after: 10 }, children: [r(l, { size: i === 0 ? 19 : 16, bold: i === 0 })] })), { w, fill: fill || BLUE });
}
function arrow(lines, w) {
  return cell(lines.map(l => new Paragraph({ keepNext: true, alignment: AlignmentType.CENTER, spacing: { after: 10 }, children: [new TextRun({ text: l, font: MONO, size: 16 })] })), { w, borders: NOBORDERS });
}
function diagram(title, rowsSpec) {
  // rowsSpec: array of rows, each row array of {box|arrow|empty}
  const widths = [2300, 1700, 2600, 1700, 1338];
  const rows = rowsSpec.map(rs => new TableRow({ children: rs.map((c, i) => {
    if (!c) return cell(new Paragraph({ keepNext: true, children: [] }), { w: widths[i], borders: NOBORDERS });
    if (c.box) return box(c.box, widths[i], c.fill);
    return arrow(c.arrow, widths[i]);
  }) }));
  return [table(widths, rows), new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 160 }, children: [r(title, { size: 18, bold: true })] })];
}
const PC = { box: ['시험 PC (Windows)', 'Tera Term / PuTTY', '로그 파일 기록', '(타임스탬프 켬)'] };
const BOARD = { box: ['BPI-R4 Pro 4E', 'MT7988A, eMMC 부팅', 'OpenWrt 24.10', 'procd 2024.12.22'], fill: 'FDE9D9' };
const UART = { arrow: ['USB-TTL 3.3V', '115200 8N1', '──────────▶', '◀──────────', '디버그 UART'] };
const LAN = { arrow: ['이더넷(LAN)', '192.168.1.0/24', '◀─────────▶', 'SSH / SCP'] };
const PC2 = { box: ['PC 유선 NIC', '192.168.1.10', '(같은 PC 가능)'] };
const PWR = { box: ['12V DC 전원', '(전원 차단/재인가', '가능해야 함)'], fill: LIGHT };
const USB = { box: ['USB 메모리', 'FAT32, 8GB 이상'], fill: LIGHT };
const BTN = { box: ['보드 버튼', 'reset (WPS)', '손으로 조작'], fill: LIGHT };
const DOWN = { arrow: ['▲', '│'] };

// ───────── 항목 상세
const CLSFILL = { '일반': 'FFFFFF', '설정 변경': 'FFF2CC', '재부팅 수반': 'FCE4D6', '파괴적': 'F4B084' };
const SETUP = { A: '구성 A (그림 2-1): 시리얼 콘솔', B: '구성 B (그림 2-2): 시리얼 콘솔 + LAN(SSH)', C: '구성 C (그림 2-3): 구성 B + USB 저장장치', D: '구성 D (그림 2-4): 구성 B + 버튼 조작·시간 측정' };

function itemBlock(it) {
  const out = [];
  out.push(h3(`시험 ${it.id}  ${it.t}` + (it.cls === '파괴적' ? '  [파괴적 시험]' : '')));
  const lw = 1900, vw = W - lw;
  const kv = (k, v, fill) => new TableRow({ cantSplit: true, children: [cell(k, { w: lw, fill: LIGHT, bold: true }), cell(v, { w: vw, fill })] });
  const lst = a => a.map((x, i) => (a.length > 1 ? `${i + 1}) ` : '') + x);
  out.push(table([lw, vw], [
    kv('시험 번호', it.id),
    kv('시험 항목', it.t),
    kv('시험 분류', it.cls, CLSFILL[it.cls]),
    kv('목적', it.purpose),
    kv('근거 해설 문서', it.basis),
    kv('시험 구성', SETUP[it.setup]),
    kv('사전 조건', lst(it.pre)),
    kv('목표 지표', lst(it.metric)),
    kv('합격 판정 기준', lst(it.pass)),
  ]));
  if (it.backup) {
    out.push(label('사전 백업 (반드시 먼저 수행)'));
    it.backup.forEach(b => out.push(bullet(b)));
  }
  out.push(label('시험 절차'));
  const sw = [700, 3600, W - 4300];
  out.push(grid(['단계', '수행 내용', '입력 명령 (# 보드 쉘, PC: 는 PC 에서)'], sw,
    it.steps.map((s, i) => [String(i + 1), s[0], s[1].split('\n').map(l => new Paragraph({ spacing: { after: 0, line: 240 }, children: [new TextRun({ text: l, font: MONO, size: 16 })] }))]),
    { align: [AlignmentType.CENTER] }));
  out.push(label('확인할 화면 (출력 예시)'));
  out.push(code(it.screen));
  out.push(p('※ 출력은 예시이다. 시각, PID, 주소, 버전 문자열은 보드마다 다르며, 판정은 위 합격 판정 기준으로 한다.', { run: { size: 16, color: '666666' }, spacing: { before: 40, after: 60 } }));
  if (it.note) out.push(p('참고: ' + it.note, { run: { size: 18, italics: true } }));
  if (it.restore) {
    out.push(label(it.cls === '파괴적' ? '복구 방법' : '원상 복구'));
    it.restore.forEach(b => out.push(bullet(b)));
  }
  if (MODE === 'tp') { out.push(gap(200)); return out; }
  out.push(label('시험 결과'));
  const rw = [1900, W - 1900];
  const blank = n => Array.from({ length: n }, () => new Paragraph({ children: [r(' ')] }));
  out.push(table(rw, [
    new TableRow({ children: [cell('측정값 / 관찰 내용', { w: rw[0], fill: LIGHT, bold: true }), cell(blank(3), { w: rw[1] })] }),
    new TableRow({ children: [cell('판정', { w: rw[0], fill: LIGHT, bold: true }), cell('☐ 합격    ☐ 불합격    ☐ 보류    ☐ 해당 없음', { w: rw[1] })] }),
    new TableRow({ children: [cell('시험 일시 / 시험자', { w: rw[0], fill: LIGHT, bold: true }), cell('20     .     .          :          /', { w: rw[1] })] }),
    new TableRow({ children: [cell('로그 파일명', { w: rw[0], fill: LIGHT, bold: true }), cell(' ', { w: rw[1] })] }),
    new TableRow({ children: [cell('비고 (결함 번호 등)', { w: rw[0], fill: LIGHT, bold: true }), cell(' ', { w: rw[1] })] }),
  ]));
  out.push(gap(200));
  return out;
}

// ───────── 본문 조립
const C = [];
if (MODE === 'tr') { require('./report_body.js')({ C, CATS, h1, h2, h3, p, r, grid, table, cell, label, bullet, code, gap, W, LIGHT, GRAY, CLSFILL, SETUP, AlignmentType, TableRow, Paragraph, HeadingLevel, WidthType, Table }); } else {
// 표지
C.push(gap(1800));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [r('BPI-R4 Pro 4E (MT7988A) OpenWrt 24.10', { size: 28 })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [r('procd 기능 시험절차서', { size: 48, bold: true })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1200 }, children: [r('(시험 절차 중심)', { size: 28 })] }));
const cw = [2600, 5000];
C.push(new Table({ alignment: AlignmentType.CENTER, width: { size: 7600, type: WidthType.DXA }, columnWidths: cw, rows: [
  ['문서 번호', 'BPI-R4P4E-PROCD-TP-001'], ['대상 소프트웨어', 'procd 2024.12.22 (커밋 42d39376)'], ['대상 보드', 'Banana Pi BPI-R4 Pro 4E (MediaTek MT7988A)'],
  ['대상 펌웨어', 'OpenWrt 24.10.0 BSP (BPI-SINOVOIP 4E 소스 빌드)'], ['문서 버전', 'v1.1 (시험 절차 중심)'], ['관련 문서', '시험 결과: 261127_procd_기능시험성적서 (BPI-R4P4E-PROCD-TR-001)'], ['작성일', '2026-11-27'], ['작성', '박채민 (초안 작성: Claude)'],
].map(([k, v]) => new TableRow({ children: [cell(k, { w: cw[0], fill: LIGHT, bold: true }), cell(v, { w: cw[1] })] })) }));
C.push(gap(600));
const sg = [1500, 2033, 2033, 2034];
C.push(new Table({ alignment: AlignmentType.CENTER, width: { size: 7600, type: WidthType.DXA }, columnWidths: sg, rows: [
  new TableRow({ children: ['구분', '작성', '검토', '승인'].map((t, i) => cell(t, { w: sg[i], fill: GRAY, bold: true, align: AlignmentType.CENTER })) }),
  new TableRow({ height: { value: 900, rule: 'atLeast' }, children: ['서명', '', '', ''].map((t, i) => cell(t, { w: sg[i], align: AlignmentType.CENTER })) }),
  new TableRow({ children: ['일자', '', '', ''].map((t, i) => cell(t, { w: sg[i], align: AlignmentType.CENTER })) }),
] }));

// 개정 이력, 목차
C.push(h1('개정 이력'));
C.push(grid(['버전', '일자', '내용', '작성'], [1200, 1600, 5238, 1600], [['v1.0', '2026-11-27', '최초 작성. 14개 분류, 63개 시험 항목의 절차와 판정 기준. 결과 기록은 별도 시험성적서로 분리.', '박채민'], ['v1.1', '2026-11-27', '261127 회차 시험 결과 반영: 3-1 콘솔 프로세스 확인 명령, 5-6 로그 식별자 예시(sh[PID]), 9-2 3단계 기대값(3/1), 12-1 grep 대상(procd:), 13-2 ujail -p 옵션 추가. 부팅 초기 로그가 필요한 7개 항목(1-2, 1-3, 2-1, 2-3, 4-4, 12-1, 14-4)에 "부팅 후 30분 이내 수행" 조건 추가. 3.3 시험 순서에 같은 내용 추가. 3.4 에 시험성적서 구성과 불합격·보류 대처방안 장 작성 규칙 추가.', '박채민']]));
C.push(gap(300));
C.push(p([r('목차', { bold: true, size: 26 })]));
C.push(new TableOfContents('목차', { hyperlink: true, headingStyleRange: '1-2' }));
C.push(p('※ 목차가 비어 보이면 Word 에서 목차 위 마우스 오른쪽 > 필드 업데이트 를 누른다.', { run: { size: 16, color: '666666' } }));

// 1. 개요
C.push(h1('1. 개요'));
C.push(h2('1.1 목적'));
C.push(p('이 문서는 BPI-R4 Pro 4E 보드의 OpenWrt 24.10 에 들어 있는 procd 가 init 시스템이자 프로세스 관리자로서 필요한 기능(부팅, 상태 전이, inittab, rcS 스크립트 실행, 서비스 관리, 장치 이벤트, 버튼, ubus, 워치독, 종료, 업그레이드, 로그, 격리)을 정상 수행하는지 보드에서 시험하기 위한 절차와 판정 기준을 정한 시험절차서이다.'));
C.push(p('시험 항목은 procd 소스 해설 문서 51편(소스 읽기 결과)을 근거로 만들었다. 해설 문서는 보드를 실행하지 않고 작성되었으므로, 이 시험은 해설 내용이 실제 보드에서 맞는지 검증하는 역할도 한다.'));
C.push(h2('1.2 범위'));
C.push(grid(['구분', '내용'], [2200, W - 2200], [
  ['시험 대상', 'procd 패키지의 /sbin/init, /sbin/procd, askfirst, udevtrigger, upgraded, libsetlbf.so. 선택: procd-ujail, procd-seccomp, uxc'],
  ['소스 기준', 'build_dir/target-aarch64_cortex-a53_musl/procd-default/procd-2024.12.22~42d39376'],
  ['보드', 'Banana Pi BPI-R4 Pro 4E, MediaTek MT7988A, eMMC(mmcblk0p5) 부팅'],
  ['제외', 'ubusd, netifd, logd, rpcd 등 다른 패키지의 내부 기능(procd 와의 연계만 본다), Wi-Fi 성능, 네트워크 처리 성능'],
  ['시험 분류', '14개 분류, 시험 항목 ' + CATS.reduce((a, c) => a + c.items.length, 0) + '개'],
]));
C.push(h2('1.3 근거 문서'));
C.push(grid(['문서', '위치'], [4200, W - 4200], [
  ['procd_전체구조개요.docx 와 파일별 해설 (51편)', 'Banana_Pi_BPI-R4_Pro_연구물\\bpi-r4prp-4e소스코드해설\\bpi-r4pro-4e\\build_dir\\target-aarch64_cortex-a53_musl\\procd-default\\procd-2024.12.22~42d39376\\'],
  ['01_BPI-R4Pro-4E_SDK사용법.docx 외', 'Banana_Pi_BPI-R4_Pro_연구물\\SDK사용법\\'],
  ['eMMC 이미지 백업', 'Banana_Pi_BPI-R4_Pro_연구물\\20261126-608MiB이미지-최초프로젝트백업\\'],
]));
C.push(h2('1.4 용어'));
C.push(grid(['용어', '뜻'], [2200, W - 2200], [
  ['PID 1', '커널이 처음 실행하는 프로세스. 부팅 중 init → (preinit) → procd 로 바뀌지만 번호는 계속 1'],
  ['preinit', '루트 파일시스템을 올리기 전 단계. /etc/preinit 쉘 스크립트와 failsafe 진입을 처리'],
  ['상태 머신', 'procd 의 EARLY → UBUS → INIT → RUNNING → SHUTDOWN → HALT 단계'],
  ['인스턴스', '서비스 안의 실행 단위(명령 한 벌). procd 가 시작, 감시, 재시작한다'],
  ['respawn', '인스턴스가 종료되면 자동으로 다시 시작하는 기능. [threshold, timeout, retry] 로 설정'],
  ['coldplug / hotplug', '부팅 시 이미 있는 장치의 이벤트를 다시 일으켜 처리 / 실행 중 생기는 장치 이벤트 처리'],
  ['ubus', 'OpenWrt 의 메시지 버스. procd 는 system, service, container, hotplug.* 객체를 등록한다'],
  ['failsafe', 'preinit 에서 들어가는 복구 모드. 설정을 무시하고 최소 쉘을 띄운다'],
]));

// 2. 시험 환경
C.push(h1('2. 시험 환경'));
C.push(h2('2.1 장비'));
C.push(grid(['장비', '사양', '용도', '수량'], [2000, 3600, 3038, 1000], [
  ['시험 보드', 'BPI-R4 Pro 4E, eMMC 에 OpenWrt 24.10 설치', '시험 대상', '1'],
  ['시험 PC', 'Windows 10/11, USB 포트, 유선 이더넷', '콘솔, SSH, 로그 기록', '1'],
  ['USB-TTL 변환기', '3.3V TTL (CP2102, FT232 등)', '디버그 UART 접속', '1'],
  ['이더넷 케이블', 'Cat5e 이상', 'PC ↔ 보드 LAN 포트', '1'],
  ['12V DC 어댑터', '보드 정격', '전원(차단/재인가 가능해야 함)', '1'],
  ['USB 메모리', 'FAT32, 8GB 이상', '6-2, 6-3 hotplug 시험', '1'],
  ['microSD', 'sdcard.img 기록본', '파괴적 시험 복구용', '1'],
]));
C.push(h2('2.2 소프트웨어'));
C.push(grid(['소프트웨어', '설정', '용도'], [2400, 3800, 3438], [
  ['Tera Term (또는 PuTTY)', '115200 bps, 8N1, 흐름 제어 없음. 로그: 파일 > 로그, "타임스탬프" 켬', '시리얼 콘솔, 부팅 로그 기록'],
  ['OpenSSH (Windows 기본)', 'ssh root@192.168.1.1, scp -O (dropbear 호환)', 'SSH 접속, 파일 복사'],
  ['시험용 스크립트', '부록 A (procdtest 서비스 등)', '서비스 관리 시험'],
  ['펌웨어 이미지', '*-squashfs-sysupgrade.itb (bin/targets/mediatek/filogic/)', '11장 업그레이드 시험'],
]));
C.push(p('※ 콘솔 속도와 LAN 주소는 OpenWrt 기본값이다. 보드 설정이 다르면 결과란 비고에 실제 값을 적는다.', { run: { size: 16, color: '666666' } }));
C.push(new Paragraph({ heading: HeadingLevel.HEADING_2, pageBreakBefore: true, children: [r('2.3 시험 구성도')] }));
C.push(p('모든 시험은 아래 네 가지 구성 중 하나로 한다. 각 시험 항목의 "시험 구성" 칸에 해당 구성을 적었다.'));
C.push(...diagram('그림 2-1  구성 A: 시리얼 콘솔 (부팅·종료 관찰용 기본 구성)', [[PC, UART, BOARD, null, null], [null, null, DOWN, null, null], [null, null, PWR, null, null]]));
C.push(...diagram('그림 2-2  구성 B: 시리얼 콘솔 + LAN(SSH)', [[PC, UART, BOARD, LAN, PC2], [null, null, DOWN, null, null], [null, null, PWR, null, null]]));
C.push(...diagram('그림 2-3  구성 C: 구성 B + USB 저장장치 (hotplug 시험)', [[PC, UART, BOARD, LAN, PC2], [null, null, { arrow: ['▲  USB 포트', '│'] }, null, null], [null, null, USB, null, null]]));
C.push(...diagram('그림 2-4  구성 D: 구성 B + 버튼 조작·시간 측정', [[PC, UART, BOARD, LAN, PC2], [null, null, { arrow: ['▲  누름/뗌', '│'] }, null, null], [null, null, BTN, null, null]]));
C.push(h2('2.4 접속과 로그 기록'));
['시리얼 콘솔: USB-TTL 의 GND, TX, RX 를 보드 디버그 UART 의 GND, RX, TX 에 교차 연결한다(VCC 는 연결하지 않는다).',
 'Tera Term 에서 해당 COM 포트, 115200 8N1 로 연다. 전원을 넣으면 BL2/U-Boot 메시지가 보여야 한다.',
 '모든 시험은 시작 전에 콘솔 로그 기록을 켜고, 파일명을 "시험번호_날짜_회차.log" (예: 4-6_20261201_1.log) 로 한다. 이 이름을 결과란 "로그 파일명" 에 적는다.',
 'SSH 를 쓰는 시험은 PC 유선 NIC 를 192.168.1.10/24 로 두고 ssh root@192.168.1.1 로 접속한다.',
 '시험 중 보드 시각이 맞지 않으면 date -s "2026-12-01 10:00:00" 으로 맞추고 시작한다(로그 시각 대조용).'].forEach(t => C.push(bullet(t)));

// 3. 시험 공통 사항
C.push(h1('3. 시험 공통 사항'));
C.push(h2('3.1 시험 분류'));
C.push(grid(['분류', '뜻', '주의'], [1700, 4200, 3738], [
  ['일반', '조회와 관찰만 한다. 보드 상태를 바꾸지 않는다', '없음'],
  ['설정 변경', '시험 파일 추가, 설정 변경을 하고 끝에 되돌린다', '"원상 복구" 를 반드시 수행'],
  ['재부팅 수반', '재부팅 또는 전원 끄기가 들어간다. 플래시에 쓰지 않는다', '진행 중인 작업 없이 수행'],
  ['파괴적', '플래시 쓰기, 설정 초기화, 비정상 리셋이 들어간다', '4장 백업 후 수행. 복구 수단 준비'],
].map((row, i) => row), { align: [] }));
C.push(h2('3.2 판정 기준'));
C.push(grid(['판정', '기준'], [1700, W - 1700], [
  ['합격', '합격 판정 기준을 모두 만족한다'],
  ['불합격', '합격 판정 기준 중 하나라도 만족하지 않는다. 시험성적서의 결함 기록표에 적는다'],
  ['보류', '시험 환경 문제(장비, 접속)로 판정할 수 없다. 사유를 비고에 적고 다시 시험한다'],
  ['해당 없음', '이 이미지에 해당 기능이나 패키지가 없다(예: 분류 13 선택 패키지). 근거를 비고에 적는다'],
]));
C.push(h2('3.3 시험 순서'));
['분류 1 → 14 순서로 한다. 앞 분류가 불합격이면 뒤 분류에 영향이 있는지 판단하고 진행한다.',
 '같은 분류 안에서는 일반 → 설정 변경 → 재부팅 수반 → 파괴적 순서가 되도록 적었다.',
 '파괴적 시험(7-4, 9-4, 11-3)은 모든 다른 시험이 끝난 뒤 마지막에 모아서 해도 된다.',
 '부팅 초기 로그를 보는 항목(1-2, 1-3, 2-1, 2-3, 4-4, 12-1, 14-4)은 보드를 재부팅한 뒤 30분 안에 먼저 수행한다. 시간이 지나면 dmesg, logread 버퍼가 순환되어 기록이 사라진다(261127 회차에서 보류 원인).',
 '5장 서비스 시험 전에 부록 A 의 procdtest 를 설치하고, 모든 시험이 끝나면 부록 A.3 정리 명령으로 지운다.'].forEach(t => C.push(bullet(t)));
C.push(h2('3.4 결과 기록 방법'));
['시험 결과는 이 절차서에 적지 않고, 시험 회차마다 별도 시험성적서(예: 261127_procd_기능시험성적서)에 적는다.',
 '시험성적서는 이 절차서의 시험 번호(1-1 ~ 14-4), 목표 지표, 합격 판정 기준을 그대로 옮겨 쓴다.',
 '절차서는 시험 방법이 바뀔 때만 개정하고, 개정하면 시험성적서의 "참조 절차서 버전" 을 맞춘다.',
 'Test report structure: 시험 개요 → 결과 총괄표 → 항목별 결과 → 분류별 요약 → 결함 기록표 → 미수행 항목 → 첨부 로그 → 불합격·보류 항목 대처방안 → 종합 판정.'.replace('Test report structure', '시험성적서 구성'),
 '시험성적서 끝부분에는 불합격·보류 항목마다 원인(확인/추정 구분), 대처방안, 재시험 조건과 시기를 적는 "불합격·보류 항목 대처방안" 장을 반드시 둔다.'].forEach(t => C.push(bullet(t)));

// 4. 백업과 복구
C.push(h1('4. 파괴적 시험의 사전 백업과 복구'));
C.push(p('파괴적 시험(7-4, 9-4, 11-3)과 설정 변경 시험 전에 아래 백업을 한다. 백업 파일은 반드시 PC 로 옮긴다(/tmp 는 재부팅하면 사라진다).'));
C.push(h2('4.1 백업'));
C.push(grid(['번호', '대상', '방법'], [900, 2200, W - 3100], [
  ['B-1', '설정 (/etc 의 변경분)', 'sysupgrade -b /tmp/backup-$(date +%Y%m%d).tar.gz\nPC: scp -O root@192.168.1.1:/tmp/backup-*.tar.gz .'],
  ['B-2', '현재 펌웨어', 'PC 에 현재 설치된 sysupgrade.itb 보관. eMMC 전체 이미지 백업은 20261126-608MiB이미지-최초프로젝트백업 폴더 사용'],
  ['B-3', '시험에서 바꾸는 파일', '바꾸기 전에 cp -a 로 /root 아래에 복사 (예: cp -a /etc/rc.button /root/rc.button.orig)'],
  ['B-4', '현재 상태 기록', 'ubus call system board > /tmp/board.txt; uci show > /tmp/uci.txt 후 PC 로 복사'],
]));
C.push(h2('4.2 복구 단계'));
C.push(grid(['단계', '상황', '복구 방법'], [900, 2600, W - 3500], [
  ['R-1', '부팅되고 설정만 잘못됨', 'PC: scp -O backup-YYYYMMDD.tar.gz root@192.168.1.1:/tmp/\nsysupgrade -r /tmp/backup-YYYYMMDD.tar.gz; reboot'],
  ['R-2', '부팅은 되나 서비스가 이상함', '시험 1-4 의 failsafe 로 들어가 mount_root 후 문제 파일 삭제, 또는 firstboot -y; reboot -f 후 R-1'],
  ['R-3', 'OpenWrt 가 부팅되지 않음 (U-Boot 는 동작)', 'failsafe 진입 시도 → 실패 시 이전 sysupgrade.itb 를 U-Boot 메뉴로 다시 기록 (SDK사용법 문서의 절차)'],
  ['R-4', '부트로더까지 손상', 'microSD(sdcard.img) 로 부팅해 eMMC 이미지 다시 기록 (SDK사용법 문서, 이미지 백업 폴더)'],
]));

// 5. 총괄표
C.push(h1('5. 시험 항목 총괄표'));
const sumRows = [];
CATS.forEach(c => c.items.forEach(it => sumRows.push([it.id, `${c.cat}. ${c.name.split(' (')[0]}`, it.t, it.cls, '', ''])));
C.push(grid(['번호', '분류', '시험 항목', '시험 분류', '시험 구성'], [800, 2600, 4000, 1238, 1000], sumRows.map((x, i) => [x[0], x[1], x[2], x[3], ''].map((v, j) => j === 4 ? CATS.flatMap(c => c.items)[i].setup : v)), { align: [AlignmentType.CENTER, null, null, AlignmentType.CENTER, AlignmentType.CENTER] }));

// 6. 시험 절차와 결과
C.push(h1('6. 시험 절차'));
C.push(p('분류마다 시험 항목을 적었다. 각 항목은 개요표(목적, 근거, 구성, 지표, 판정 기준), 시험 절차, 확인할 화면, 원상 복구 순서로 되어 있다. 결과는 시험성적서에 적는다.'));
CATS.forEach((c, ci) => {
  const hd = new Paragraph({ heading: HeadingLevel.HEADING_2, pageBreakBefore: ci > 0, children: [r(`6.${c.cat}  분류 ${c.cat}. ${c.name}`)] });
  C.push(hd);
  C.push(p(c.intro));
  c.items.forEach(it => C.push(...itemBlock(it)));
});

// 9. 미시험 항목
C.push(h1('7. 미시험 항목 (해설에서 지적했으나 재현하지 않는 것)'));
C.push(p('아래는 해설 문서가 지적했지만 보드 손상 위험이 크거나 정상 운용으로는 재현할 수 없어 이 절차서에서 시험하지 않는 항목이다. 코드 검토나 별도 시험 장비(오류 주입)로 확인한다.'));
C.push(grid(['관련 소스', '지적 내용 (해설 요지)', '미시험 사유'], [2000, 4400, 3238], [
  ['sysupgrade.c, upgraded.c', 'command 가 NULL 이면 upgraded 인자 검사 실패로 PID 1 이 종료할 수 있음. stage2 실패 후에도 재부팅', 'PID 1 종료 시 커널 패닉. 플래시 손상 위험'],
  ['initd/preinit.c', 'fork 실패 시 그대로 반환해 init 이 멈출 수 있음', 'fork 실패를 일으키려면 오류 주입 필요'],
  ['plug/coldplug.c', 'udevtrigger fork 실패 시 EARLY 에서 넘어가지 못할 수 있음', '오류 주입 필요'],
  ['plug/hotplug.c', 'load-firmware 의 open 실패 검사 오류(음수 반환을 놓침)', 'FW_LOADER_USER_HELPER 가 꺼져 있으면 경로 자체가 쓰이지 않음 (6-5 결과로 판단)'],
  ['watchdog.c', 'WDTFD 값을 검사하지 않음. 드라이버 타임아웃 설정 실패를 확인하지 않음', '환경변수 조작은 PID 1 에서만 가능'],
  ['jail/jail.c, cgroups.c, cgroups-bpf.c, seccomp-oci.c', 'netns_fd 미초기화, swap_max 변환 반대, eBPF 부착 실패 무시, 알 수 없는 seccomp 이름 처리', '선택 패키지와 OCI 컨테이너 환경 필요. 분류 13 결과에 따라 별도 시험'],
  ['uxc.c', 'uxc_set 의 mkdir 비교 오류, autostart 미초기화', '컨테이너 번들 필요'],
  ['signal.c', '시그널 핸들러 안에서 비안전 함수 호출', '경합 조건이라 재현이 확률적'],
]));

// 부록 A
C.push(h1('부록 A. 시험용 스크립트'));
C.push(h2('A.1 시험 서비스 /etc/init.d/procdtest'));
C.push(p('5장, 4-5, 4-7, 13-3, 14-1 에서 쓰는 시험 서비스다. /tmp/procdtest.mode 파일 내용으로 동작을 바꾼다. 운영 서비스와 이름이 겹치지 않는다. 설치만 하고 enable 은 4-5, 4-7 에서만 한다.'));
C.push(grid(['모드 (/tmp/procdtest.mode)', '동작', '쓰는 시험'], [2600, 4700, 2338], [
  ['(파일 없음) 기본', '5초마다 "hello-procd FOO=값" 출력, respawn 3600 5 5', '4-5, 4-7, 5-2~5-4, 5-6, 5-8, 14-1'],
  ['crash', '1초 뒤 exit 1, respawn 3600 1 3', '5-5'],
  ['ignore_term', 'SIGTERM 무시, term_timeout 3', '5-7'],
  ['jail', '기본 + procd_add_jail procdtest log', '13-3'],
]));
C.push(gap(80));
C.push(code(`#!/bin/sh /etc/rc.common
# procd 시험용 서비스 (시험 후 삭제)
START=99
USE_PROCD=1

start_service() {
	local mode="$(cat /tmp/procdtest.mode 2>/dev/null)"
	local foo="$(cat /tmp/procdtest.foo 2>/dev/null)"
	[ -n "$foo" ] || foo=abcd

	procd_open_instance
	case "$mode" in
	crash)
		procd_set_param command /bin/sh -c "sleep 1; exit 1"
		procd_set_param respawn 3600 1 3
		;;
	ignore_term)
		procd_set_param command /bin/sh -c 'trap "" TERM; while true; do sleep 1; done'
		procd_set_param term_timeout 3
		;;
	*)
		procd_set_param command /bin/sh -c 'while true; do echo "hello-procd FOO=$FOO"; sleep 5; done'
		procd_set_param respawn 3600 5 5
		[ "$mode" = jail ] && procd_add_jail procdtest log
		;;
	esac
	procd_set_param env FOO="$foo"
	procd_set_param stdout 1
	procd_set_param stderr 1
	procd_close_instance
}`));
C.push(h2('A.2 설치 방법'));
C.push(code(`# PC 에서 파일로 저장한 뒤 복사하는 방법
PC: scp -O procdtest root@192.168.1.1:/etc/init.d/procdtest
# 보드에서
chmod +x /etc/init.d/procdtest
/etc/init.d/procdtest start
ubus call service list '{"name":"procdtest"}'`));
C.push(p('※ 시리얼 콘솔에 직접 붙여 넣을 때는 cat > /etc/init.d/procdtest <<\'EOF\' 로 시작하고 마지막 줄에 EOF 를 넣는다. 탭 문자가 바뀌어도 동작에는 영향이 없다.', { run: { size: 16, color: '666666' } }));
C.push(h2('A.3 모든 시험이 끝난 뒤 정리'));
C.push(code(`/etc/init.d/procdtest stop; /etc/init.d/procdtest disable
rm -f /etc/init.d/procdtest /tmp/procdtest.mode /tmp/procdtest.foo
rm -f /etc/init.d/zzecho /etc/init.d/zzk1 /etc/init.d/zzk2 /etc/init.d/zzbad /etc/init.d/zznoexec
rm -f /etc/rc.d/S98zzecho /etc/rc.d/K01zzk1 /etc/rc.d/K02zzk2 /etc/rc.d/S96zzbad /etc/rc.d/S97zznoexec
rm -f /etc/hotplug.d/block/99-hptest /etc/hotplug.d/iface/99-hpdtest '/etc/hotplug.d/iface/99-hp space'
[ -d /root/rc.button.orig ] && { rm -rf /etc/rc.button; cp -a /root/rc.button.orig /etc/rc.button; }
sed -i '\\#/etc/upg-mark#d' /etc/sysupgrade.conf; rm -f /etc/upg-mark
ls /etc/rc.d/ | grep -E 'zz|procdtest' || echo clean`));

// 부록 B
C.push(h1('부록 B. 콘솔에서 확인할 주요 메시지'));
C.push(grid(['메시지', '나오는 곳', '뜻', '관련 시험'], [3300, 1500, 3200, 1638], [
  ['init: Console is alive', 'dmesg', 'init 이 콘솔을 연결함', '1-2'],
  ['init: - watchdog -', 'dmesg', 'init 이 워치독을 엶', '1-2, 9-1'],
  ['kmodloader: loading / done loading', 'dmesg', '부트 모듈 적재 시작/끝', '1-3, 14-4'],
  ['init: - preinit -', 'dmesg', 'preinit 단계 진입', '1-2'],
  ['Press the [f] key and hit [enter]', '콘솔', 'failsafe·디버그 수준 선택 대기', '1-4, 12-2'],
  ['- failsafe -', '콘솔', 'failsafe 진입', '1-4'],
  ['procd: - early -', 'dmesg', 'procd 상태 EARLY', '2-1'],
  ['procd: - ubus -', 'dmesg', 'procd 상태 UBUS', '2-1, 2-3'],
  ['procd: - init -', 'dmesg', 'procd 상태 INIT (inittab 실행)', '2-1'],
  ['Please press Enter to activate this console.', '콘솔', 'askfirst 대기', '3-2, 3-3'],
  ['procd: - init complete -', 'logread', 'procd 상태 RUNNING', '2-1, 4-4'],
  ['procd: start/stop /etc/rc.d/Sxx... - took', 'logread (debug ≥ 2)', 'rc 스크립트 실행 기록', '4-2, 12-2'],
  ['Instance ... in a crash loop', 'logread', '크래시 루프 판정', '5-5'],
  ['procd: - shutdown -', '콘솔', '종료 절차 시작', '4-6, 10-x'],
  ['procd: - power down - / - reboot -', '콘솔', 'HALT 단계 종류', '10-1, 10-3'],
  ['Watchdog has previously reset the system', 'dmesg/logread', '이전 리셋 원인이 워치독', '9-4'],
  ['Watchdog handover / Performing system upgrade', '콘솔', 'upgraded 인계, stage2 실행', '11-3'],
]));

}
const TITLE = MODE === 'tr' ? 'procd 기능 시험성적서' : 'procd 기능 시험절차서';
const DOCNO = MODE === 'tr' ? `${process.env.TRNO || 'BPI-R4P4E-PROCD-TR-001'} (${process.env.ROUND || '261127'})` : 'BPI-R4P4E-PROCD-TP-001 v1.1';
const doc = new Document({
  creator: '박채민', title: TITLE, features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 20 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 32, bold: true, font: FONT, color: '1F3864' }, paragraph: { spacing: { before: 240, after: 200 }, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 26, bold: true, font: FONT, color: '2E5597' }, paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 22, bold: true, font: FONT }, paragraph: { spacing: { before: 280, after: 100 }, outlineLevel: 2, keepNext: true, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '2E5597', space: 2 } } } },
    ],
  },
  numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } } } }, { level: 1, format: LevelFormat.BULLET, text: '-', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 800, hanging: 260 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [r('BPI-R4 Pro 4E ' + TITLE + '  |  ' + DOCNO, { size: 16, color: '808080' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], font: FONT, size: 16 })] })] }) },
    children: C,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('written', b.length); });
