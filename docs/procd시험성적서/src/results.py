import json
LOG='logs_261127/procd_test_261127.log'
W='2026-11-27 {t} KST / 박채민 (SSH 자동 실행: Claude)'
R={}
def M(i,t,v,m,p,obs,note='',restore=None,defect='',sumnote=''):
    R[i]=dict(kind='실측',when=W.format(t=t),v=v,m=m,p=p,obs=obs,note=note,log=f'{LOG} ("=== {i}" 구간)',defect=defect,sumnote=sumnote)
    if restore: R[i]['restore']=restore
def E(i,exp,obs,reason):
    R[i]=dict(kind='예상',exp=exp,obs='예상 결과: '+obs,note='미수행 사유: '+reason,sumnote=reason)
RB='재부팅 필요(이번 회차 재부팅 금지)'
DONE='■ 완료 (CLEANUP 구간에서 시험 파일 삭제 확인)'
R['_info']=dict(serial='(미기록)',release='OpenWrt 24.10-SNAPSHOT r0-d876c3d6 (mediatek/filogic, builddate 1780403702)',kernel='6.6.93',
 procd='procd 2024.12.22~42d39376-r1, procd-ujail -r1, procd-seccomp -r1 (uxc 미설치)',optpkg='■ procd-ujail   ■ procd-seccomp   ☐ uxc',
 boot='eMMC (커널 인자 root=/dev/fit0, console=ttyS0,115200n1)',period='2026-11-27 16:29:58 ~ 16:30:49 KST (52초, 부팅 후 약 7.4시간 경과 상태)',
 place='원격 (KICTECH-AI-5090 → 보드 SSH)',tester='박채민 (스크립트 자동 실행: Claude)',pc='KICTECH-AI-5090, Windows, OpenSSH',
 console='시리얼 콘솔 미사용 (SSH 로 수행)',uart='미사용',lan='192.168.10.19 / (PC 주소 미기록)',usb='미사용',image='미사용 (11장 미수행)')
M('1-1','16:29:58','합격',['5종 모두 존재'],['충족','충족','충족'],'proc, sysfs, tmpfs(/tmp), tmpfs(/dev, noexec,nosuid,size=512k), devpts(/dev/pts) 확인. /proc, /sys 는 relatime.')
M('1-2','16:29:58','보류',['/proc/1/exe -> /sbin/procd','미확인 (dmesg 순환으로 부팅 초기 로그 소실)'],['충족','미확인','충족'],'PID 1 = /sbin/procd. PREINIT 없음, WDTFD=3. dmesg 에 init:/procd: 줄이 남아 있지 않음.','부팅 직후 다시 시험하거나 시리얼 콘솔 로그로 확인 필요')
M('1-3','16:29:58','보류',['미확인 (부트 단계 kmodloader 로그 소실)'],['미확인','미확인'],'modules-boot.d 26개 확인. dmesg 에는 2단계(modules.d) 완료 줄(38.7초)만 남음.','부팅 직후 재시험 필요')
E('1-4','합격','f 입력 시 "- failsafe -", PID 1 은 /sbin/init, reboot -f 로 복귀',RB)
M('2-1','16:29:58','보류',['미확인'],['미확인','미확인'],'dmesg, logread 모두 부팅 초기 기록이 순환되어 없음.','부팅 직후 재시험 필요')
E('2-2','합격','커널 시작 ~ init complete 약 40~60초 (kmodloader 2단계 완료가 38.7초)',RB)
M('2-3','16:29:58','보류',['미확인'],['미확인','미확인','충족'],'udevtrigger 프로세스 없음(none). early~ubus 시각은 로그 소실.','')
M('3-1','16:29:58','보류',['3줄: sysinit, shutdown, askconsole'],['충족','미확인'],'inittab 3줄 일치. ps 에서 askfirst/login.sh 패턴이 안 잡힘(로그인 쉘 표시 이름 차이로 추정).','절차서 개선: ps w 전체를 보고 판단하도록 명령 수정 필요')
E('3-2','합격','"Please press Enter to activate this console." 출력 후 Enter 로 쉘',RB+' 및 시리얼 콘솔 필요')
E('3-3','합격','exit 후 1초 안에 안내 문구 재출력','시리얼 콘솔 필요 (SSH 로는 시험 불가)')
M('4-1','16:29:58','합격',['S 43개, K 12개','0개'],['충족','충족'],'끊어진 링크(BROKEN) 없음. 최근 추가 링크 S98ksmbd/K05ksmbd(11-26).')
E('4-2','합격','디버그 수준 2 부팅 시 S00 ~ S99 가 이름 순서로 하나씩 실행','디버그 수준 선택 재부팅 필요. 이번 실행에서 start/stop 로그 0줄(디버그 꺼짐) 확인')
E('4-3','합격','"/etc/rc.d/S98zzecho: rcs-echo-test arg=boot" 기록',RB)
M('4-4','16:29:58','보류',['미확인'],['미확인','미확인'],'logread 에 init complete 와 S 스크립트 기록이 남아 있지 않음(로그 순환).','')
E('4-5','합격','enable 시 S99procdtest 생성, 재부팅 후 running',RB)
E('4-6','합격','K-TEST 인자 shutdown, K-HANG 15~25초 뒤 중단 후 재부팅',RB)
E('4-7','합격','오류 스크립트가 있어도 init complete 도달',RB)
M('5-1','16:29:58','합격',['12개','3개 (mtkhnat, smp, urandom_seed)'],['충족','충족','충족'],'서비스 33개 등록, running:true 21개. running:false 3개는 실행 후 끝나는 일회성 스크립트로 판단.','running:false 사유는 일회성 서비스로 추정(미검증)')
M('5-2','16:29:58','합격',['1초 안에 running:true (pid 13529)','stop 1초 후 소멸'],['충족','충족'],'start → running, pid 13529. stop → 목록 비고 stopped.',restore=DONE)
M('5-3','16:30:00','합격',['restart 13611→13669, 같은 설정 reload 13669→13669, 변경 reload 13669→13777'],['충족','충족','충족'],'변경 reload 후 FOO=zzzz.',restore=DONE)
M('5-4','16:30:06','합격',['5초 (16:30:06 kill → 16:30:11 새 PID 13894)'],['충족','충족'],'respawn {3600,5,5} 확인.',restore=DONE)
M('5-5','16:30:14','합격',['4회 충돌 후 판정','판정 후 running:false 유지'],['충족','충족','미확인'],'"Instance procdtest::instance1 s in a crash loop 4 crashes, 1 seconds since last crash" (해설이 지적한 \'s\' 문구 그대로). exit_code 1.','3번째 기준(기본 모드 재시작)은 다음 단계 5-7 에서 정상 시작으로 갈음',restore=DONE)
M('5-6','16:30:14','합격',['5초 간격 기록 (16:29:58, 16:30:01 …)'],['충족','충족'],'daemon.info 로 기록. 식별자는 서비스 이름이 아니라 sh[PID].','식별자가 procdtest 가 아닌 sh 로 나옴(절차서 예시 수정)',restore=DONE)
M('5-7','16:30:26','합격',['약 3초 (16:30:27 stop → 16:30:30 소멸)'],['충족','충족'],'SIGTERM 무시 프로세스가 term_timeout 3초 뒤 강제 종료.',restore=DONE)
M('5-8','16:30:06','합격',['FOO=abcd','PPid 1'],['충족','충족'],'Uid 0.',restore=DONE)
M('5-9','16:30:37','불합격',['반영 안 됨 (3초 후에도 OpenWrt)'],['미충족','충족'],'uci 변경 후 reload_config 했으나 /proc/sys/kernel/hostname 이 OpenWrt 그대로. 되돌린 뒤 OpenWrt 확인.','D-04. 원인(트리거 미등록, 대기 시간 부족 등) 미확인',restore='■ 완료 (hostname OpenWrt 확인)',defect='D-04')
M('6-1','16:30:43','합격',['0개'],['충족','충족'],'console, mmcblk0, null, ttyS0, watchdog 노드 확인. MISSING 없음.')
E('6-2','합격','삽입 3초 안에 /dev/sda, sda1 생성, 제거 시 삭제','USB 메모리 물리 조작 필요')
E('6-3','합격','block add/remove 4줄 기록','USB 메모리 물리 조작 필요')
M('6-4','16:30:44','합격',['실행됨','LD_PRELOAD 차단됨'],['충족','충족','충족'],'hotplug.* 객체 12개. "hpd-test: A=ifup I=testif LDP=" 기록.',restore=DONE)
M('6-5','16:30:46','합격',['0개','phy 1개 (phy0)'],['충족','충족','충족'],'CONFIG_FW_LOADER_USER_HELPER=y (procd load-firmware 경로 사용 가능). mt7996e WM/DSP/WA 펌웨어, 2.5GbE PHY 펌웨어 적재 확인. 실패 메시지 없음.','phy 1개가 보드 사양과 맞는지 확인 필요(MLO 구성)')
E('7-1','합격','pressed/released 한 쌍씩 기록, 3초 누름 SEEN=3','버튼 물리 조작 필요')
E('7-2','합격','pressed 후 2초 뒤 ACTION=timeout SEEN=2','버튼 물리 조작 필요. 참고: 원본 reset 스크립트는 pressed 에서 return 5 → 5초 뒤 timeout 에서 failsafe LED 표시')
E('7-3','합격','1초 미만 누름 시 "REBOOT" 출력 후 재부팅 (원본 스크립트: SEEN<1)',RB+', 버튼 조작 필요')
E('7-4','합격','5초 이상 누름 시 "FACTORY RESET" 후 jffs2reset, 재부팅 (원본 스크립트: SEEN>=5 이고 overlay 있음)','파괴적 시험(이번 회차 금지)')
M('8-1','16:30:46','합격',['container, service, system, hotplug.* 12개','7개'],['충족','충족'],'system 메서드 board, info, reboot, watchdog, signal, validate_firmware_image, sysupgrade.')
M('8-2','16:30:46','합격',['모두 일치'],['충족','충족','충족'],'kernel 6.6.93, model "Bananapi BPI-R4-PRO-4E", board_name bananapi,bpi-r4-pro-4e, system "ARMv8 Processor rev 0", release 24.10-SNAPSHOT r0-d876c3d6.')
M('8-3','16:30:46','합격',['uptime 26803 vs 26802.82 (1초 이내)','memory.total 4117946368 = MemTotal 4021432 kB × 1024 (차 0)'],['충족','충족','충족'],'root, tmp 항목 있음. swap 0.')
M('8-4','16:30:46','합격',['종료됨'],['충족'],'sleep 1000 (pid 15737) 에 signum 15 → terminated.')
E('8-5','합격','ubusd 재시작 후 5초 안에 ubus 응답 회복','SSH 세션과 netifd 연결에 영향 우려로 원격 실행 제외')
M('9-1','16:30:47','합격',['running, timeout 30, frequency 5'],['충족','충족'],'PID 1 fd 3 → /watchdog (경로 표시가 /dev 없이 나옴). dmesg 에 워치독 드라이버 줄은 순환으로 없음.')
M('9-2','16:30:47','불합격',['60/5, 60/30, 3/1, 30/5'],['미충족','충족'],'1·2·4단계는 예상과 같음. 3단계(frequency 5, timeout 3 요청)는 예상 10/5 가 아니라 timeout 3 / frequency 1 로 적용. 리셋 없음, 30/5 로 복구 확인.','D-05. 해설의 보정 규칙 순서(frequency 먼저 timeout/2 로 줄임)를 다시 확인해 절차서 기대값 수정 필요',restore='■ 완료 (30/5 확인)',defect='D-05')
E('9-3','합격','magicclose 후 stop 해도 60초 동안 리셋 없음','실패 시 보드 리셋 위험(이번 회차 금지)')
E('9-4','합격','stop 후 25~35초에 하드웨어 리셋','파괴적 시험(이번 회차 금지)')
E('10-1','합격','"- shutdown -" 후 30초 안에 Restarting system',RB)
E('10-2','합격','10-1 과 같은 종료 순서',RB)
E('10-3','합격','"- power down -" 후 정지',RB+', 전원 재인가 필요')
M('10-4','16:30:47','합격',['재부팅 없음 (uptime 26803.86 → 26805.86)'],['충족','충족'],'logread: "daemon.err procd: Got unexpected signal 1".')
E('10-5','합격','SIGTERM 무시 프로세스가 있어도 10-1 측정값 +3초 안에 재부팅',RB)
E('11-1','합격','valid:true, sysupgrade -T rc=0','시험 이미지(.itb) 복사 필요, 이번 회차 준비 안 됨')
E('11-2','합격','valid:false, sysupgrade -T rc≠0','시간 단축을 위해 생략(실행은 가능)')
E('11-3','합격','Upgrade completed 후 재부팅, 설정 유지','파괴적 시험(이번 회차 금지)')
M('12-1','16:30:49','보류',['미확인 (dmesg 의 procd 줄 소실)'],['미확인','미확인'],'grep procd 결과가 시험 서비스(procdtest) 출력만 잡힘. 상태 메시지는 로그 순환으로 없음.','부팅 직후 재시험. 절차서 명령을 "procd:" 로 좁힐 필요')
E('12-2','합격','디버그 3 선택 시 start/stop 로그 = S 링크 수 × 2 (86줄)',RB)
M('13-1','16:30:49','합격',['procd-ujail, procd-seccomp 설치. uxc 없음'],['충족'],'/sbin/ujail, /sbin/utrace 있음. 네임스페이스: cgroup ipc mnt net pid user uts.','uxc 없음 → 13-5 해당 없음')
M('13-2','16:30:49','보류',['미확인'],['미확인','미확인'],'ujail 이 "Not using namespaces, capabilities or seccomp !!!" 와 사용법을 출력하고 실행 안 함.','절차서 명령 오류: 네임스페이스 옵션(-p, -r 등)을 줘야 함. 절차서 수정 후 재시험')
E('13-3','합격','인스턴스의 mnt 네임스페이스가 PID 1 과 다름','시간 단축을 위해 생략(13-2 명령 수정 후 함께 시험)')
E('13-4','합격','seccomp 프로필 적용 서비스에서 Seccomp: 2','대상 서비스 선정 필요, 이번 회차 생략')
M('13-5','16:30:49','해당 없음',['uxc 미설치. ubus call container list 는 빈 목록으로 성공'],['미확인'],'container 객체 자체는 응답함.','13-1 결과 uxc 미설치')
M('14-1','16:30:33','불합격',['끝 1글자 변경: PID 14116 유지, FOO=abcd 유지 / 끝 2글자 변경: 유지 / 첫 글자 변경: 14116→14270, FOO=zbxy'],['미충족','충족'],'끝부분만 바꾼 설정은 reload 해도 무시되고, 앞부분을 바꾸면 반영됨. 해설(utils.c, blobmsg_list_equal 의 memcmp 범위)이 지적한 결함과 일치.','D-01 (결함 확인)',restore=DONE,defect='D-01')
M('14-2','16:30:45','불합격',['실행 안 됨 (hpsp-test 기록 없음)'],['미충족','충족'],'같은 방식의 6-4 는 기록됐으나, 이름에 공백이 있는 스크립트는 기록 없음. 쉘 오류는 syslog 로 남지 않아 오류 문구는 확인 못 함.','D-02 (결함 확인, 영향 낮음)',restore=DONE,defect='D-02')
M('14-3','16:30:47','불합격',['범위 밖 pid: ubus 명령이 Invalid argument 로 거부(rc=254) / 없는 pid 99999: rc=0'],['미충족','충족'],'4294967295 는 ubus CLI 가 정수로 받지 않아 procd 까지 가지 않음(해설 지적 경로는 미확인). 없는 pid 에 대한 kill 오류는 무시되고 성공(rc=0) 반환 → 해설 지적과 일치.','D-03 (일부 확인)',defect='D-03')
M('14-4','16:30:49','보류',['미확인 (부트 단계 kmodloader 로그 소실)','-'],['미확인','미확인'],'2단계(modules.d) 완료는 38.7초.','부팅 직후 5회 측정 필요')
R['_defects']=[
 ['D-01','14-1','설정 값의 끝부분(마지막 4바이트 이내)만 바뀌면 reload 해도 인스턴스가 다시 시작되지 않음','14-1 절차, 로그 "=== 14-1"','중간','utils/utils.c (blobmsg_list_equal)','소스 수정 검토(memcmp 길이를 blob_raw_len 으로)'],
 ['D-02','14-2','/etc/hotplug.d 스크립트 이름에 공백이 있으면 실행되지 않음','14-2 절차, 로그 "=== 14-2"','낮음','hotplug-dispatch.c (따옴표 없는 ". %s")','이름에 공백 금지로 운용, 소스 수정은 선택'],
 ['D-03','14-3','system signal 이 없는 pid 에 대해서도 성공을 돌려줌','14-3 절차, 로그 "=== 14-3"','낮음','system.c (proc_signal, kill 반환값 무시)','기록만'],
 ['D-04','5-9','hostname 변경 후 reload_config 해도 3초 안에 반영 안 됨','5-9 절차, 로그 "=== 5-9"','중간','service/trigger.c, /etc/init.d/system (원인 미확인)','대기 시간 늘려 재시험, system 서비스 트리거 확인'],
 ['D-05','9-2','watchdog timeout<=frequency 요청 시 보정 결과가 해설 기대값(10/5)과 다름(3/1)','9-2 절차, 로그 "=== 9-2"','낮음','watchdog.c, system.c (watchdog 메서드)','해설 규칙 재확인 후 절차서 기대값 수정'],
]
R['_procfix']=['3-1: 로그인 쉘 확인 명령 수정','5-6: 로그 식별자 예시를 sh[PID] 로 수정','12-1: grep 대상을 "procd:" 로 좁힘','13-2: ujail 실행 옵션 보완','9-2: 3단계 기대값 재검토','1·2·4·12·14-4: 부팅 초기 로그가 필요한 항목은 부팅 직후 수행하도록 순서 명시']

BOOTCAUSE='보드가 켜진 지 약 7.4시간 뒤에 시험해 dmesg/logread 버퍼가 순환되어 부팅 초기 기록이 사라짐(확인). 기능 이상의 근거는 없음.'
BOOTACT=['절차서 v1.1 조건대로 재부팅 후 30분 안에 재시험','시리얼 콘솔 로그(타임스탬프)를 함께 기록해 dmesg 순환과 무관하게 판정','(선택) 부팅 직후 dmesg 를 파일로 남기는 rc.local 한 줄 추가 또는 커널 log_buf_len 확대 검토']
BOOTRT='다음 회차, 재부팅 직후 (재부팅 허용 회차)'
R['_actions']=[
 dict(id='5-9',v='불합격',defect='D-04',cause='원인 미확인. 추정: ① 3초 대기 부족 ② system 서비스에 config 변경 trigger 가 등록되지 않음 ③ 이 BSP 의 /etc/init.d/system reload 가 hostname 을 적용하지 않음',action=['대기 시간을 10초로 늘려 재시험','ubus call service list \'{"name":"system","verbose":true}\' 로 triggers 항목 확인','/etc/init.d/system reload 를 직접 실행해 반영되면 procd trigger 경로 문제, 안 되면 스크립트 문제로 분리','원인에 따라 결함 기록표 D-04 의 관련 소스 갱신'],retest='다음 회차 (SSH 로 가능, 재부팅 불필요)'),
 dict(id='9-2',v='불합격',defect='D-05',cause='확인: frequency 를 timeout/2 로 먼저 줄이는 규칙 때문에 3/1 이 됨. 해설의 보정 순서 해석이 실제와 달라 절차서 기대값(10/5)이 틀린 것으로 판단(코드 결함 아님, 잠정)',action=['절차서 v1.1 에서 기대값을 3/1 로 수정함(완료)','watchdog.c 해설 6장의 보정 규칙 설명 정정','운용 참고: timeout 3초 같은 짧은 값도 그대로 받아들이므로 실제 운용 설정에서는 최소값을 정해 둘 것'],retest='다음 회차 v1.1 기준 재시험 (합격 예상)'),
 dict(id='14-1',v='불합격',defect='D-01',cause='확인: 설정 값의 끝부분만 바뀌면 reload 로 감지하지 못함. 해설이 지적한 utils.c blobmsg_list_equal 의 memcmp 비교 길이(헤더 4바이트만큼 짧음)와 일치',action=['패치 작성: memcmp 길이를 blob_raw_len 기준으로 바꿔 속성 전체를 비교','package/system/procd/patches 에 패치 추가 후 procd 재빌드, 보드에 procd 패키지만 교체 설치','임시 우회: 설정을 바꾼 뒤에는 reload 대신 restart 사용','패치 후 14-1, 5-3 재시험'],retest='패치 적용 후 (재빌드 필요)'),
 dict(id='14-2',v='불합격',defect='D-02',cause='확인: 이름에 공백이 있는 hotplug.d 스크립트가 실행되지 않음. 해설(hotplug-dispatch.c 가 경로를 따옴표 없이 쉘에 넘김)과 일치. 쉘 오류 문구는 syslog 에 남지 않아 미확인',action=['운용 규칙: /etc/hotplug.d 아래 파일 이름에 공백을 쓰지 않음(영향 낮음)','(선택) 경로를 따옴표로 감싸는 패치','재시험 때 쉘 오류 문구를 보려면 procd 디버그 수준을 올리거나 시리얼 콘솔에서 확인'],retest='패치를 적용할 경우에만 재시험'),
 dict(id='14-3',v='불합격',defect='D-03',cause='확인: 없는 pid 에 대한 signal 요청이 성공(rc=0)을 반환(kill 반환값 무시). 범위 밖 pid(4294967295)는 ubus 명령줄이 먼저 거부해 procd 의 처리는 미확인',action=['영향 낮음, 기록 유지','ubus ACL 에서 system.signal 접근이 root 로 제한되어 있는지 확인(/usr/share/acl.d)','(선택) kill 반환값을 ubus 오류로 돌려주는 패치','범위 밖 pid 는 ubus CLI 대신 ubus 라이브러리 시험 도구로 확인 검토'],retest='ACL 확인은 다음 회차, 패치는 선택'),
 dict(id='1-2',v='보류',cause=BOOTCAUSE+' PID 1 과 환경변수 기준은 충족.',action=BOOTACT,retest=BOOTRT),
 dict(id='1-3',v='보류',cause=BOOTCAUSE,action=BOOTACT,retest=BOOTRT),
 dict(id='2-1',v='보류',cause=BOOTCAUSE,action=BOOTACT,retest=BOOTRT),
 dict(id='2-3',v='보류',cause=BOOTCAUSE+' udevtrigger 잔류 없음은 충족.',action=BOOTACT,retest=BOOTRT),
 dict(id='4-4',v='보류',cause=BOOTCAUSE,action=BOOTACT+['디버그 수준 2 부팅(4-2)과 함께 수행하면 S 스크립트 순서와 init complete 를 한 번에 확인 가능'],retest=BOOTRT),
 dict(id='12-1',v='보류',cause=BOOTCAUSE+' 또 grep 대상이 넓어 시험 서비스 출력만 잡힘(절차서 오류, 확인).',action=['절차서 v1.1 에서 grep 대상을 "procd:" 로 수정함(완료)']+BOOTACT[:2],retest=BOOTRT),
 dict(id='14-4',v='보류',cause=BOOTCAUSE,action=BOOTACT+['5회 부팅 측정이 필요하므로 재부팅 시험(2-2)과 같은 회차에 묶어 수행'],retest=BOOTRT),
 dict(id='3-1',v='보류',cause='확인: 절차서의 ps 확인 패턴이 로그인 쉘(-ash) 표시와 맞지 않음(절차서 오류). inittab 내용은 충족.',action=['절차서 v1.1 에서 확인 명령 수정함(완료)','v1.1 명령으로 재시험'],retest='다음 회차 (SSH 로 가능)'),
 dict(id='13-2',v='보류',cause='확인: 절차서 명령에 격리 옵션이 없어 ujail 이 실행하지 않고 사용법만 출력(절차서 오류).',action=['절차서 v1.1 에서 -p 옵션 추가함(완료, 보드 미확인)','재시험 때도 실행되지 않으면 ujail -h 로 이 빌드의 옵션 목록을 확인해 절차서 v1.2 에 반영','13-3(서비스 jail) 을 같은 회차에 수행'],retest='다음 회차 (SSH 로 가능)'),
]
R['_actsum']=['1순위 D-01(14-1): 서비스 설정 변경이 반영되지 않는 실제 기능 결함. 패치와 재빌드로 해결하고 재시험.','2순위 D-04(5-9): 원인 분리 시험(대기 시간, 트리거 확인, 직접 reload)을 SSH 로 바로 할 수 있음.','3순위 보류 9개: 재부팅 허용 회차에 부팅 직후 한 번에 재시험(7개), 절차서 v1.1 명령으로 재시험(2개).','D-02, D-03, D-05 는 영향이 낮거나 절차서 수정으로 해결되어 기록만 유지.']

json.dump(R,open('results.json','w'),ensure_ascii=False,indent=1)
print(len([k for k in R if not k.startswith('_')]))
