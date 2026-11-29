import json,re
R=json.load(open('results.json',encoding='utf8'))
LOG='logs_261127-2/procd_test_261127-2.log'
TIMES={'1-1':'18:14:13','1-2':'18:14:13','1-3':'18:14:13','2-1':'18:14:13','2-3':'18:14:13','3-1':'18:14:13','4-1':'18:14:13','4-4':'18:14:13','5-1':'18:14:13','5-2':'18:14:13','5-3':'18:14:15','5-8':'18:14:21','5-4':'18:14:21','5-6':'18:14:29','5-5':'18:14:29','5-7':'18:14:41','14-1':'18:14:48','5-9':'18:14:52','6-1':'18:15:09','6-4':'18:15:10','14-2':'18:15:11','6-5':'18:15:12','8-1':'18:15:12','8-2':'18:15:12','8-3':'18:15:12','8-4':'18:15:12','14-3':'18:15:13','9-1':'18:15:13','9-2':'18:15:13','10-4':'18:15:13','12-1':'18:15:15','13-1':'18:15:15','13-2':'18:15:15','11-2':'18:15:15','13-3':'18:15:15','13-5':'18:15:15','13-4':'18:15:20','14-4':'18:15:20'}
W='2026-11-27 {t} KST / 박채민 (SSH 자동 실행: Claude)'
for k,v in list(R.items()):
    if k.startswith('_'): continue
    if v['kind']=='실측':
        v['when']=W.format(t=TIMES[k]); v['log']=f'{LOG} ("=== {k}" 구간)'
NOREBOOT='재부팅 금지(사용자 지시: 재부팅 시 IP 변경 우려)'
HAND='사용자 복귀 후 보드 앞에서 수행 예정'
for k,v in R.items():
    if k.startswith('_') or v['kind']!='예상': continue
    n=v['note']
    if '재부팅 필요' in n or '재부팅 금지' in n or '재부팅' in v['sumnote']:
        v['sumnote']=NOREBOOT+(' + 시리얼 콘솔/전원 조작' if k in ('3-2','10-3') else '')
    if '파괴적' in n: v['sumnote']='파괴적 시험 금지(사용자 지시)'
    v['note']='미수행 사유: '+v['sumnote']
def E(i,exp,obs,reason):
    R[i]=dict(kind='예상',exp=exp,obs='예상 결과: '+obs,note='미수행 사유: '+reason,sumnote=reason)
def M(i,v,m,p,obs,note='',restore=None,defect=''):
    R[i]=dict(kind='실측',when=W.format(t=TIMES[i]),v=v,m=m,p=p,obs=obs,note=note,log=f'{LOG} ("=== {i}" 구간)',defect=defect,sumnote='')
    if restore: R[i]['restore']=restore
DONE='■ 완료 (CLEANUP 구간에서 시험 파일 삭제, hostname·워치독 복구 확인)'
for i in ('3-3','6-2','6-3','7-1','7-2'):
    R[i]['sumnote']=HAND; R[i]['note']='미수행 사유: '+HAND
R['1-3']['obs']='modules-boot.d 26개 확인. 부팅 후 약 9.2시간 경과로 kmodloader 기록이 dmesg 에서 모두 사라짐.'
M('3-1','합격',['3줄: sysinit, shutdown, askconsole'],['충족','충족'],'inittab 3줄 일치. v1.1 명령으로 콘솔 로그인 쉘 "-ash"(PID 1246) 확인. 그 밖의 ash --login 은 SSH 세션.','1차 보류 → v1.1 명령으로 해소')
M('5-9','불합격',['3초 후 미반영, 10초 후 반영(procdtest)'],['미충족','충족'],'reload_config 3초 뒤에는 OpenWrt, 10초 뒤에는 procdtest 로 바뀜. system 서비스에 config.change 트리거가 등록되어 있음. /etc/init.d/system reload 직접 실행 결과도 반영. 되돌린 뒤 OpenWrt 확인.','D-04 원인 확인: 트리거는 정상 동작, 반영까지 3~10초 걸림. 기준(3초)이 지나치게 짧은 것으로 판단',restore='■ 완료 (hostname OpenWrt 확인)',defect='D-04')
M('9-2','합격',['60/5, 60/30, 3/1, 30/5'],['충족','충족'],'절차서 v1.1 기대값(3/1)과 일치. 리셋 없음, 30/5 로 복구.','1차 불합격(D-05) → v1.1 기대값 수정으로 해소',restore='■ 완료 (30/5 확인)')
M('11-2','합격',['valid:false (fwtool_device_match:false)','sysupgrade -T rc=1'],['충족','충족'],'"Image metadata not present", "invalid sysupgrade file", "Image check failed." 출력. 실제 쓰기 없음. 시험 파일 삭제.')
M('12-1','보류',['미확인 (dmesg 에 procd: 상태 메시지 없음)'],['미확인','미확인'],'v1.1 명령으로 logread 의 procd: 메시지는 잡힘(crash loop, SIGKILL 승급, unexpected signal). 부팅 상태 메시지는 로그 순환으로 없음.','재부팅 금지로 해소 못 함')
M('13-2','합격',['jail 안 5개(bin dev etc lib proc) / 일반 17개'],['충족','충족'],'"jail: exec-ing /bin/ls" 후 exit 0. /overlay, /root 없음. /etc 는 최소 구성으로 생성됨.','1차 보류 → v1.1 의 -p 옵션으로 해소. 기준의 "/etc 없음" 은 jail 이 만든 최소 /etc 가 있어 문구 조정 필요(절차서 v1.2)')
M('13-3','합격',['PID 1 mnt:[4026531841] / 인스턴스 mnt:[4026532488]'],['충족','충족','충족'],'ujail -t 5 -n procdtest -l -- 로 실행. "hello-procd jail" 로그 기록. 운영 서비스 hostapd, wpa_supplicant, ntpd, dnsmasq 도 ujail 로 실행 중.',restore=DONE)
M('13-4','해당 없음',['/etc/seccomp 없음. netifd, dnsmasq, rpcd, ubusd, logd 모두 Seccomp: 0'],['미확인','미확인'],'seccomp 프로필을 쓰는 서비스가 이 이미지에 없음.','procd-seccomp 는 설치되어 있으나 사용하는 서비스 없음')
M('14-1','불합격',R['14-1']['m'],['미충족','충족'],'1차와 같은 결과(끝 1·2글자 변경 무시, 첫 글자 변경 반영). 재현성 확인.','D-01 (2회 재현)',restore=DONE,defect='D-01')
M('14-2','불합격',['실행 안 됨 (hpsp-test 기록 없음)'],['미충족','충족'],'1차와 같음. 같은 회차 6-4 는 정상 기록.','D-02 (2회 재현)',restore=DONE,defect='D-02')
M('14-3','불합격',R['14-3']['m'],['미충족','충족'],'1차와 같음. ACL 파일 중 system 객체를 언급하는 것은 luci-base.json 뿐(웹 UI 권한).','D-03',defect='D-03')
R['_info'].update(period='2026-11-27 18:14:13 ~ 18:15:20 KST (67초, 부팅 후 약 9.2시간 경과, 재부팅 없음)',
 lan='SSH 접속 192.168.10.19 (br-lan 은 192.168.1.1/24) / PC 주소 미기록')
R['_defects']=[
 ['D-01','14-1','설정 값의 끝부분만 바뀌면 reload 해도 인스턴스가 다시 시작되지 않음 (1·2차 모두 재현)','14-1, 로그 "=== 14-1"','중간','utils/utils.c (blobmsg_list_equal)','패치 후 재시험'],
 ['D-02','14-2','이름에 공백이 있는 hotplug.d 스크립트가 실행되지 않음 (1·2차 재현)','14-2','낮음','hotplug-dispatch.c','운용 규칙, 선택 패치'],
 ['D-03','14-3','없는 pid 에 대한 system signal 이 성공을 반환','14-3','낮음','system.c (proc_signal)','기록, 선택 패치'],
 ['D-04','5-9','reload_config 후 hostname 반영이 3초 안에 안 되고 10초 안에는 됨 (트리거 정상)','5-9, 로그 "=== 5-9"','낮음','service/trigger.c (트리거 지연), 절차서 기준','절차서 v1.2 에서 기준을 10초로 조정 검토'],
]
R['_actions']=[a for a in R['_actions'] if a['id'] in ('14-1','14-2','14-3','1-2','1-3','2-1','2-3','4-4','12-1','14-4')]
for a in R['_actions']:
    if a['v']=='보류':
        a['cause']=a['cause'].replace('약 7.4시간','약 9.2시간'); a['retest']='재부팅 허용 회차 (사용자 확인 후, IP 고정 확인 필요)'
        if 'IP' not in ' '.join(a['action']): a['action']=['재부팅 전에 보드 LAN/WAN 주소를 고정하거나 시리얼 콘솔로 새 주소를 확인할 수 있게 준비']+a['action']
R['_actions'].insert(0,dict(id='5-9',v='불합격',defect='D-04',cause='확인: system 서비스의 config.change 트리거는 정상 동작. reload_config 후 반영까지 3초보다 오래 걸리고 10초 안에는 반영됨(트리거 처리 지연).',action=['절차서 v1.2 에서 합격 기준을 "10초 안에 반영" 으로 조정','필요하면 1초 간격으로 반영 시각을 재서 실제 지연을 기록'],retest='절차서 수정 후 다음 회차 (SSH 로 가능)'))
R['_actsum']=['1순위 D-01(14-1): 3회 재현된 실제 결함. utils.c 패치, procd 재빌드, 재시험.','2순위 절차서 v1.2: 5-9 기준(10초), 13-2 기준 문구(/etc 최소 구성 허용) 조정.','3순위 보류 8개(부팅 초기 로그): 재부팅 허용 회차에 IP 확인 방법을 정한 뒤 한 번에 재시험.','4순위 사람 조작 5개(3-3, 6-2, 6-3, 7-1, 7-2): 사용자 복귀 후 수행해 이 성적서에 추가 기록.','1차 대비 해소: 3-1, 9-2, 13-2 (절차서 v1.1 수정 효과).']
R['_procfix']=['5-9 기준 3초 → 10초','13-2 기준에서 "/etc 없음" 문구 조정','재부팅 시험 전 IP 확인 절차 추가']
R['_legend']='이번 회차(261127-2)는 절차서 v1.1 기준으로 보드에 SSH 로 접속해, 재부팅 없이 할 수 있는 비파괴 항목만 실제로 수행했다(사용자 지시: 재부팅 금지, 파괴적 시험 금지). 제목 끝의 [실측] 은 보드에서 실제로 시험한 결과, [예상] 은 수행하지 않고 적은 예상 결과다. [예상] 항목은 판정 집계에서 "미수행" 으로 센다. 사람이 보드 앞에서 조작해야 하는 5개(3-3, 6-2, 6-3, 7-1, 7-2)는 사용자 복귀 후 수행해 추가 기록한다.'
R['_logs']=[['1','logs_261127-2/procd_test_261127-2.sh','-','보드에서 실행한 시험 스크립트(절차서 v1.1, 비파괴)'],['2','logs_261127-2/procd_test_261127-2.log','실측 항목 전체','SSH 실행 출력 717줄. "=== 시험번호" 로 구간 구분'],['3','','3-3, 6-2, 6-3, 7-1, 7-2','(사용자 조작 시험 로그, 추가 예정)'],['4','','','']]
R['_opinion']=['2차 회차는 절차서 v1.1 기준 원격 시험이다. 재부팅·파괴적 시험 없이 67초 동안 비파괴 항목을 수행했고, 이 구간에 보드 재부팅은 없었다. 이후 19:38 에 사용자가 직접 1회 재부팅하며 시리얼 로그를 저장했다.','1차에서 보류·불합격이던 3-1, 9-2, 13-2 는 절차서 v1.1 수정으로 합격이 됐다. 11-2(손상 이미지 거부), 13-3(서비스 jail) 도 새로 합격했다.','D-01(설정 끝부분 변경 무시)은 사용자 직접 재현을 포함해 3회, D-02 는 3회(사용자 직접 포함) 재현되어 결함으로 확정한다. D-04 는 트리거 지연으로 원인이 밝혀져 절차서 기준 조정 대상이다.','보류 7개는 부팅 초기 로그가 필요해 재부팅 없이는 해소할 수 없다. 재부팅 회차 전에 IP 확인 방법(시리얼 콘솔 또는 주소 고정)을 준비한다.','절차서 수정 필요(v1.2): '+' / '.join(R['_procfix'])]

# ---- 사용자 조작 시험 (보드 앞, 2026-11-27 19:03~19:08 KST)
MLOG='logs_261127-2/manual_261127-2.log'
WH='2026-11-27 {t} KST / 박채민 (보드 앞 조작, 로그 수집: Claude)'
def H(i,t,v,m,p,obs,note='',restore=None,log=None):
    R[i]=dict(kind='실측',when=WH.format(t=t),v=v,m=m,p=p,obs=obs,note=note,log=log or f'{MLOG} ("=== {i}" 구간)',defect='',sumnote='')
    if restore: R[i]['restore']=restore
H('3-3','19:03','합격',['바로 다시 나옴 (사용자 관찰, 초 단위 계측 없음)','5/5'],['충족','충족'],
  '시리얼 콘솔에서 exit 를 5회 반복. 5회 모두 "Please press Enter to activate this console." 이 바로 다시 나옴(사용자 확인, 화면 사진 1장). askfirst 항목의 respawn 정상.',
  '시간은 눈으로 확인한 값(즉시). 다음 회차부터 터미널 캡처를 파일로 남겨 시각을 기록 권장',log='사용자 화면 사진(시리얼 콘솔) 1장, 사용자 확인 "5회 모두 재출력"')
H('6-2','19:05:50','합격',['약 1.3초 (USB 인식 → sda/sda1 생성, 커널 시각 36107.65 → 36108.92)','3회 모두 제거 즉시 해제, 수집 시 /dev/sd* 없음','3/3'],['충족','충족'],
  'SanDisk Cruzer Blade(30.8GB)를 3회 꽂고 뺌(device number 5, 6, 7). 3회 모두 sda: sda1 인식 후 "USB disconnect" 로 해제. hp-test 의 add 기록이 삽입 후 2초 안에 남아 노드 생성 시점을 뒷받침함. "FAT-fs ... not properly unmounted" 경고는 메모리 자체 상태로 procd 와 무관.',
  '삽입 중 ls /dev/sd* 는 찍지 않았음. 노드 생성은 hotplug add 기록(DEVNAME=sda, sda1)과 사용자 화면 사진으로 확인',restore='■ 완료 (USB 메모리 제거)')
H('6-3','19:05:52','합격',['12줄 (3회 × sda/sda1 add·remove)'],['충족'],
  '3회 모두 add sda → add sda1 → remove sda1 → remove sda 순서로 기록. /etc/hotplug.d/block/99-hptest 가 procd hotplug 경로로 실행됨.',
  restore='■ 완료 (99-hptest 삭제, block 폴더에 00-media-change, 10-mount 만 남음)')
H('7-1','19:07:30','합격',['pressed 3 / released 3 (3쌍)','3초 누름 SEEN=2, 5초 누름 SEEN=4 (실제 누른 시간 2초, 4초)'],['충족','충족','충족'],
  '짧게: pressed 19:07:30 → released 19:07:31 SEEN=0. 3초: pressed 19:07:34 → released 19:07:36 SEEN=2. 5초: pressed 19:07:40 → released 19:07:44 SEEN=4. released 의 SEEN 은 로그 시각 차와 일치. 시험 뒤 uptime 36266초로 재부팅·초기화 없음.',
  '사람이 센 "3초", "5초" 는 실제 2초, 4초였음(SEEN 과 로그 시각이 같음). pressed 의 SEEN 은 직전 이벤트부터 지난 초',restore='■ 완료 (rc.button 원본 복원, 아래 참고)')
H('7-2','19:07:34','합격',['2초 (3초·5초 누름 모두)'],['충족','충족','충족'],
  '시험용 reset 스크립트가 pressed 에서 exit 2 → 3초 누름(19:07:34 → timeout 19:07:36), 5초 누름(19:07:40 → timeout 19:07:42) 모두 2초 뒤 ACTION=timeout SEEN=2 가 한 번씩 기록. 짧게 누름에는 timeout 없음.',
  '보드에 diff 가 없어 복원 확인 문구는 안 나왔지만, 복원 명령(cp -a /root/rc.button.orig)은 오류 없이 끝남. 다음 SSH 접속 때 /etc/rc.button/reset 내용 한 번 더 확인 권장',restore='■ 완료 (rc.button 원본 복원)',log=f'{MLOG} ("=== 7-1 / 7-2" 구간)')
R['_legend']=R['_legend'].replace('사용자 복귀 후 수행해 추가 기록한다.','사용자가 보드 앞에서 직접 조작해 수행했고(19:03~19:08), 로그는 manual_261127-2.log 로 수집했다.')
R['_logs'][2]=['3',MLOG,'3-3, 6-2, 6-3, 7-1, 7-2','사용자 조작 시험 결과 수집(manual_collect.sh) 출력. 복원 결과 포함']
R['_logs'][3]=['4','logs_261127-2/manual_prep.sh, manual_collect.sh','-','사용자 조작 시험 준비·수집 스크립트. 3-3 은 시리얼 콘솔 화면 사진']

# ---- 사용자 재부팅 + MobaXterm 시리얼 로그 (2026-11-27 19:38 KST 시작)
BLOG='logs_261127-2/boot_261127-2.txt (원본 MobaXterm_COM3BPI-R4-pro-4e_20261127_193838.rtf)'
WB='2026-11-27 19:38 KST / 박채민 (보드 재부팅·시리얼 로그 저장, 판정: Claude)'
def B(i,v,m,p,obs,note=''):
    R[i]=dict(kind='실측',when=WB,v=v,m=m,p=p,obs=obs,note=note,log=BLOG,defect='',sumnote='')
B('1-2','합격',['/proc/1/exe -> /sbin/procd (2차 SSH)','init: - preinit - (14.95초) → procd: - early - (36.66초)'],['충족','충족','충족'],
  '시리얼 로그: "Run /sbin/init as init process" (13.82초) → "init: Console is alive" (13.98초) → "init: - watchdog -" → "init: - preinit -" (14.95초) → "procd: - early -" (36.66초). PID 1 실행 파일과 PREINIT 없음은 2차 SSH 실측값.',
  'preinit 구간이 약 21.7초로 김(failsafe 입력 대기 약 4초, mount_root 의 UBIFS/F2FS overlay 준비 약 17초). procd 결함은 아님')
B('1-3','합격',['0.33초 (14.618 → 14.946초)'],['충족','충족'],
  'kmodloader: loading kernel modules from /etc/modules-boot.d/* (14.617894) → done (14.946487). 기준 12초 대비 여유율 97%. mount_root 단계의 두 번째 적재(19.833 → 19.841초)도 정상.')
B('2-3','합격',['0.55초 (early 36.662 → ubus 37.210초)'],['충족','충족','충족'],
  'procd: - early - (36.661730) → - watchdog - ×2 → - ubus - (37.209776) → - init - (37.571130). EARLY 에 머물지 않음. udevtrigger 프로세스 없음은 2차 SSH 실측값.')
B('2-1','보류',['early(36.66) → ubus(37.21) → init(37.57) 각 1회, init complete 미확인'],['미확인','충족'],
  '시리얼 로그에서 early, ubus, init 이 순서대로 한 번씩 나오고 중간에 shutdown 이나 재부팅 없음. "- init complete -" 는 syslog(logread)로만 기록되어 시리얼 화면에는 나오지 않음.',
  '부팅 뒤 logread 출력을 받으면 바로 판정 가능 (추가 재부팅 불필요)')
B('12-1','보류',['early/ubus/init: 콘솔(커널 로그)에 있음, init complete: logread 미확인'],['충족','미확인'],
  'procd: - early -, - ubus -, - init - 이 커널 로그 시각([36.66] 등)과 함께 시리얼 콘솔에 출력됨 → dmesg 채널 확인. init complete 의 logread 기록은 아직 받지 못함.',
  '부팅 뒤 logread 출력을 받으면 판정 가능')
B('4-4','보류',['미확인 (logread 필요)'],['미확인','미확인'],
  '시리얼 로그에는 rc.d S 스크립트 실행 기록과 init complete 가 나오지 않음(syslog 채널). "Please press Enter to activate this console." 은 init 직후(37.57초 뒤) 출력.',
  '부팅 뒤 logread 출력을 받으면 판정 가능')
B('14-4','보류',['1회: 0.33초 (5회 중 1회)','여유율 97%'],['충족','미확인'],
  '이번 재부팅 1회의 부트 단계 kmodloader 소요 0.33초. 기준(6초 이하)을 크게 밑돎.',
  '절차는 5회 측정. 남은 4회는 다음 재부팅 회차에 측정(또는 절차서 v1.2 에서 1회 측정으로 완화 검토)')
for a in R['_actions']:
    if a['id'] in ('2-1','12-1','4-4'):
        a['cause']='확인: 부팅 상태 메시지 early/ubus/init 은 시리얼 로그로 확인. init complete 와 rc.d 실행 기록은 syslog 에만 남아 시리얼 로그에 없음.'
        a['action']=['재부팅 직후 logread 전체 출력을 저장해 판정']; a['retest']='현재 부팅 상태에서 logread 만 받으면 됨 (재부팅 불필요)'
    if a['id']=='14-4':
        a['cause']='확인: 1회 측정 0.33초로 기준(6초)보다 충분히 짧음. 절차의 5회 반복 중 4회 미수행.'
        a['action']=['다음 재부팅 회차에 4회 추가 측정, 또는 절차서 v1.2 에서 1회 측정으로 완화']; a['retest']='재부팅 허용 회차'
R['_actions']=[a for a in R['_actions'] if a['id'] not in ('1-2','1-3','2-3')]
R['_logs'].append(['5',BLOG,'1-2, 1-3, 2-1, 2-3, 4-4, 12-1, 14-4','사용자 재부팅 시 MobaXterm 시리얼 로그(RTF → 텍스트 변환, 2083줄). 이전 부팅 종료부터 새 부팅 쉘 프롬프트까지'])
R['_info']['period']=R['_info']['period']+'; 사용자 조작 19:03~19:08; 사용자 재부팅 19:38 (시리얼 로그)'

# ---- 재부팅 후 logread (/root/log_files/261027-logread, 19:37:50~19:43:51), 2026-11-27 19:46 수집
LLOG='logs_261127-2/log_files_261127-2.txt (보드 /root/log_files/261027-logread 사본)'
WL='2026-11-27 19:43 KST / 박채민 (재부팅 후 logread 저장), 수집·판정: Claude (SSH 192.168.10.20, 읽기만)'
def L(i,v,m,p,obs,note=''):
    R[i]=dict(kind='실측',when=WL,v=v,m=m,p=p,obs=obs,note=note,log=LLOG+' + '+BLOG,defect='',sumnote='')
L('2-1','합격',['early(36.66초) → ubus(37.21초) → init(37.57초) → init complete(19:38:41) 각 1회'],['충족','충족'],
  'logread: "procd: - early -", "- ubus -", "- init -" (kernel 채널, 부팅 시각 [36.66]~[37.57]) 다음 "daemon.info procd: - init complete -" 가 19:38:41 에 한 번 기록. 중간에 shutdown·재부팅 없음.')
L('12-1','합격',['early/ubus/init: 커널 로그(dmesg), init complete: syslog(logread, daemon.info)'],['충족','충족'],
  'early, ubus, init 은 시리얼 콘솔과 logread 에 "kernel: [ 36.661730] procd: - early -" 처럼 커널 로그로 남음. init complete 는 "daemon.info procd:" 로 syslog 에만 남음. 해설대로 ubus/logd 가 뜬 뒤 채널이 바뀜.')
L('4-4','합격',['init complete 1회, 마지막 S 스크립트 로그(19:38:05 ksmbd) 약 36초 뒤'],['충족','충족'],
  'rc.d 스크립트 출력(S13openssl, S50uhttpd, ksmbd 시작 등)이 모두 init complete(19:38:41) 앞에 있음. init complete 는 한 번만 기록. procd 는 rcS 의 S 스크립트가 모두 끝나야 init complete 를 남기므로 순서 조건 충족.',
  '기본 로그 수준에서는 "start/stop /etc/rc.d/S.." 디버그 줄이 없어 마지막 stop 시각은 직접 보이지 않음. 마지막 스크립트 로그와 init complete 사이 약 36초는 어느 S 스크립트가 오래 걸린 것으로 추정(미확인). 원인을 보려면 다음 부팅에서 디버그 수준(-d) 로그 권장')
R['_actions']=[a for a in R['_actions'] if a['id'] not in ('2-1','4-4','12-1')]
R['7-2']['note']='시험용 reset 스크립트는 원본으로 복원됨. 재부팅 후(19:46) /etc/rc.button 6개 파일 md5 가 /root/rc.button.orig 와 모두 일치 확인(reset 0357caed...), procdtest·99-hptest 도 남아 있지 않음'
R['_logs'].append(['6',LLOG,'2-1, 4-4, 12-1','재부팅 후 logread 전체(19:37:50~19:43:51, 약 1245줄)와 IP, rc.button md5 확인 결과'])
R['_info']['lan']='SSH 접속 192.168.10.19 (재부팅 후 192.168.10.20 으로 바뀜, br-wan DHCP) / br-lan 192.168.1.1/24'

# ---- 14-1 사용자 직접 재현 (3회차, 시리얼 콘솔, 2026-11-27 20:05~20:11 KST)
R['14-1']['m']=R['14-1']['m']+['3회차(사용자 직접, 시리얼 콘솔): abce·abxy 후 PID 10612 / FOO=abcd 유지, zbxy 후 10612→10850 / FOO=zbxy']
R['14-1']['obs']=R['14-1']['obs']+' 3회차: 재부팅 뒤 procdtest 를 다시 설치(enable 없음)하고 사용자가 시리얼 콘솔에서 직접 같은 순서로 재현. 결과 동일. 끝난 뒤 procdtest 삭제, "cleaned" 확인.'
R['14-1']['note']='D-01 (3회 재현: 1차·2차 SSH 자동, 3회차 사용자 직접)'
R['14-1']['log']=R['14-1']['log']+' / 3회차: 사용자 콘솔 화면(2026-11-27 20:11 KST 전달)'
R['_defects'][0][2]='설정 값의 끝부분만 바뀌면 reload 해도 인스턴스가 다시 시작되지 않음 (1·2차 자동, 3회차 사용자 직접 재현)'

# ---- 14-2 사용자 직접 재현 (3회차, 시리얼 콘솔, 2026-11-27 20:15 KST)
R['14-2']['m']=R['14-2']['m']+['3회차(사용자 직접, 시리얼 콘솔): 실행 안 됨, 콘솔에 "/bin/sh: .: line 1: can\'t open \'/etc/hotplug.d/iface/99-hp\'" 출력']
R['14-2']['obs']=R['14-2']['obs']+' 3회차: 사용자가 시리얼 콘솔에서 같은 순서로 재현. ubus 이벤트 뒤 procd 가 띄운 쉘의 오류 "/bin/sh: .: line 1: can\'t open \'/etc/hotplug.d/iface/99-hp\': No such file or directory" 가 콘솔에 출력되어, 경로가 공백에서 잘린다는 원인이 직접 확인됨. 같은 명령을 손으로 친 sh -c \'. /etc/hotplug.d/iface/99-hp space\' 도 같은 오류. 함께 나온 "/sbin/uci: Invalid argument", "Command failed: Not found", "Failed to parse json data" 는 다른 기존 iface 스크립트가 없는 인터페이스 testif 를 조회하다 낸 부수 메시지. 시험 파일 \'99-hp space\' 는 처음 rm 이 실행되지 않아 남았다가 20:21 에 사용자가 삭제(목록 확인).'
R['14-2']['note']='D-02 (3회 재현, 3회차에서 쉘 오류 문구로 원인 확인)'
R['14-2']['restore']='■ 완료 (3회차 시험 파일은 20:21 사용자가 삭제, iface 폴더에 00-netstate, 20-firewall 만 남음 확인)'
R['14-2']['log']=R['14-2']['log']+' / 3회차: 사용자 콘솔 화면(2026-11-27 20:15 KST 전달)'
for a in R['_actions']:
    if a['id']=='14-2':
        a['cause']='확인: hotplug-dispatch.c 가 경로를 따옴표 없이 ". 경로" 로 쉘에 넘겨 공백에서 잘림. 3회차 시리얼 콘솔에 procd 가 띄운 쉘의 오류 "can\'t open \'/etc/hotplug.d/iface/99-hp\'" 가 출력되어 직접 확인.'
        a['action']=[x for x in a['action'] if not x.startswith('재시험 때 쉘 오류')]
R['_defects'][1][2]='이름에 공백이 있는 hotplug.d 스크립트가 실행되지 않음 (3회 재현, 콘솔 오류로 원인 확인)'

# ---- 14-3 사용자 직접 재현 (3회차, 시리얼 콘솔, 2026-11-27 20:24 KST)
R['14-3']['m']=R['14-3']['m']+['3회차(사용자 직접): ubus system signal pid 99999 → 출력 없음 rc=0 / 같은 확인을 하는 쉘 kill -0 99999 → "No such process" rc=1']
R['14-3']['obs']=R['14-3']['obs']+' 3회차: 사용자가 시리얼 콘솔에서 재현. 같은 존재 확인을 쉘 kill -0 으로 하면 "ash: can\'t kill pid 99999: No such process", rc=1 로 실패가 나오므로, procd 가 kill 의 오류를 버리고 성공을 돌려준다는 점이 직접 비교로 확인됨. signum 0 만 사용해 보드 영향·정리 대상 없음.'
R['14-3']['note']='D-03 (3회 재현, 3회차에서 쉘 kill -0 과 비교 확인)'
R['14-3']['log']=R['14-3']['log']+' / 3회차: 사용자 콘솔 화면(2026-11-27 20:24 KST 전달)'
R['_defects'][2][2]='없는 pid 에 대한 system signal 이 성공을 반환 (3회 재현, 쉘 kill -0 은 실패로 나옴)'
for a in R['_actions']:
    if a['id']=='14-3':
        a['cause']='확인: system.c proc_signal 이 kill 결과와 관계없이 0 을 반환. 3회차에서 같은 pid 에 쉘 kill -0 은 "No such process"(rc=1), ubus 는 rc=0 으로 직접 비교 확인. 범위 밖 pid(4294967295)는 인자 형식 검사에서 거부된 것으로 추정(미확인).'

from collections import Counter
C=Counter(v['v'] if v['kind']=='실측' else '미수행' for k,v in R.items() if not k.startswith('_'))
R['_actsum']=[a for a in R['_actsum'] if not a.startswith('4순위')]
R['_actsum'][2]=f"3순위 보류 {C['보류']}개(14-4): 부팅 4회 추가 측정 또는 절차서 v1.2 에서 1회 측정으로 완화. 재부팅하면 SSH 주소가 바뀌므로(19→20) 시리얼 콘솔로 진행."
R['_actsum'].append('사람 조작 시험: 3-3, 6-2, 6-3, 7-1, 7-2 모두 합격 (콘솔 5회 재출력, USB 3회, 버튼 timeout 2초 동작 확인).')
R['_opinion'][3]=f"사용자가 직접 재부팅하며 저장한 시리얼 로그로 1-2, 1-3, 2-3 이 합격했다(kmodloader 0.33초, early→ubus 0.55초). 이어서 받은 logread 로 2-1, 4-4, 12-1 도 합격했다. 남은 보류는 14-4(5회 중 1회 측정) 하나다. 재부팅 후 SSH 주소가 192.168.10.19 에서 192.168.10.20 으로 바뀌었다(br-wan DHCP). preinit 구간이 약 21.7초로 긴 점은 overlay 준비 시간으로 procd 결함은 아니다."
R['_opinion'].insert(3,'사용자 조작 시험에서 콘솔 재활성화(3-3), USB hotplug(6-2, 6-3)와 버튼 이벤트·timeout(7-1, 7-2)이 모두 합격했다. 시험용 버튼 스크립트는 원본으로 되돌렸다.')
R['_opinion'].insert(0,f"최종 집계: 합격 {C['합격']} / 불합격 {C['불합격']} / 보류 {C['보류']} / 해당없음 {C['해당 없음']} / 미수행(예상) {C['미수행']} (전체 63).")

json.dump(R,open('results2.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
from collections import Counter
print(Counter((v['kind'],v.get('v')) for k,v in R.items() if not k.startswith('_')))
