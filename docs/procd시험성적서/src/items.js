// procd 시험 항목 데이터
// cls: 일반 | 재부팅 수반 | 설정 변경 | 파괴적
module.exports = [
// ───────────────────────── 1
{ cat: 1, name: "부팅·초기화 (init, preinit)", intro: "커널이 실행한 /sbin/init 이 기초 파일시스템 마운트, 부트 모듈 적재, preinit 을 거쳐 같은 PID 1 로 procd 에 넘기는지 확인한다. 근거: init.c, early.c, mkdev.c, preinit.c 해설.",
items: [
{ id: "1-1", t: "기초 파일시스템 마운트", cls: "일반", setup: "A",
  purpose: "init 의 early() 가 /proc, /sys, /dev(tmpfs), /dev/pts, /tmp 를 올바른 형식으로 마운트했는지 확인한다.",
  basis: "initd/early.c해설, plug/coldplug.c해설(EARLY 에서 /dev 재마운트)",
  pre: ["보드가 정상 부팅되어 쉘 프롬프트(root@OpenWrt:~#)가 보일 것"],
  steps: [["시리얼 콘솔에서 마운트 목록을 출력한다.", "mount | grep -E ' on /(proc|sys|dev|dev/pts|tmp) '"],
          ["/dev 의 마운트 옵션을 따로 확인한다.", "grep ' /dev ' /proc/mounts"]],
  screen: `root@OpenWrt:~# mount | grep -E ' on /(proc|sys|dev|dev/pts|tmp) '
proc on /proc type proc (rw,nosuid,nodev,noexec,noatime)
sysfs on /sys type sysfs (rw,nosuid,nodev,noexec,noatime)
tmpfs on /tmp type tmpfs (rw,nosuid,nodev,noatime)
tmpfs on /dev type tmpfs (rw,nosuid,noexec,noatime,size=512k,mode=755)
devpts on /dev/pts type devpts (rw,nosuid,noexec,noatime,mode=600,ptmxmode=000)`,
  metric: ["필수 마운트 5종(/proc, /sys, /dev, /dev/pts, /tmp) 존재 수"],
  pass: ["5종이 모두 존재한다.", "/dev 는 tmpfs, /dev/pts 는 devpts 형식이다.", "/dev 에 noexec, nosuid 옵션이 있다."] },
{ id: "1-2", t: "init → procd 교체 (PID 1 유지)", cls: "일반", setup: "A",
  purpose: "init 이 preinit 종료 후 execvp 로 /sbin/procd 로 바뀌고, 프로세스 번호가 1 로 유지되는지 확인한다.",
  basis: "initd/preinit.c해설(spawn_procd), procd.c해설",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "정상 부팅 완료 상태"],
  steps: [["PID 1 의 실행 파일과 명령줄을 확인한다.", "ls -l /proc/1/exe; cat /proc/1/cmdline | tr '\\0' ' '; echo"],
          ["부팅 로그에서 init 과 procd 의 단계 메시지를 확인한다.", "dmesg | grep -E 'init:|procd:' | head -20"],
          ["procd 환경에 PREINIT 이 남아 있지 않은지 확인한다.", "tr '\\0' '\\n' < /proc/1/environ | grep -E '^(PREINIT|WDTFD|DBGLVL)='"]],
  screen: `lrwxrwxrwx 1 root root 0 ... /proc/1/exe -> /sbin/procd
/sbin/procd
[    3.1] init: Console is alive
[    3.1] init: - watchdog -
[    4.0] kmodloader: loading kernel modules from /etc/modules-boot.d/*
[    4.3] kmodloader: done loading kernel modules from /etc/modules-boot.d/*
[    4.4] init: - preinit -
[    9.8] procd: - early -
[    9.8] procd: - watchdog -
[   10.5] procd: - watchdog -
[   10.6] procd: - ubus -
[   10.7] procd: - init -
WDTFD=3            <- 예시. 없을 수도 있다(기록만 한다)`,
  metric: ["PID 1 실행 파일", "init: - preinit - 와 procd: - early - 의 출현 순서"],
  pass: ["/proc/1/exe 가 /sbin/procd 를 가리킨다.", "init: - preinit - 다음에 procd: - early - 가 나온다.", "PREINIT 환경변수가 PID 1 환경에 없다."] },
{ id: "1-3", t: "부트 단계 커널 모듈 적재 (kmodloader)", cls: "일반", setup: "A",
  purpose: "init 이 /etc/modules-boot.d 모듈을 kmodloader 로 적재하고, 대기 한도(약 12초) 안에 끝나는지 확인한다.",
  basis: "initd/init.c해설(1200회 × 10ms 대기, 그동안 워치독 핑)",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "정상 부팅 완료 상태"],
  steps: [["부트 모듈 목록을 확인한다.", "ls /etc/modules-boot.d/"],
          ["kmodloader 시작과 끝 시각을 확인한다.", "dmesg | grep kmodloader"],
          ["끝 시각에서 시작 시각을 빼 소요 시간을 기록한다.", "(계산하여 결과란에 기록)"]],
  screen: `[    4.012] kmodloader: loading kernel modules from /etc/modules-boot.d/*
[    4.301] kmodloader: done loading kernel modules from /etc/modules-boot.d/*`,
  metric: ["kmodloader 소요 시간(초)"],
  pass: ["loading 과 done 메시지가 모두 있다.", "소요 시간이 12초 미만이다(권장 3초 이하, 여유율 기록)."] },
{ id: "1-4", t: "preinit failsafe 진입 (키 입력)", cls: "재부팅 수반", setup: "A",
  purpose: "preinit 단계에서 failsafe 로 들어갈 수 있는지, 이때 PID 1 이 아직 init 인지 확인한다. 장애 복구 수단의 동작 확인이다.",
  basis: "initd/preinit.c해설(/etc/preinit, lib/preinit 의 30_failsafe_wait 등), initd/init.c해설(init 의 시그널 처리)",
  pre: ["시리얼 콘솔 로그 기록 시작(Tera Term: 파일 > 로그, 타임스탬프 켜기)"],
  steps: [["보드를 재부팅한다.", "reboot"],
          ["콘솔에 failsafe 안내가 나오면 2초 안에 f 를 누르고 Enter 를 누른다.", "f [Enter]"],
          ["failsafe 쉘에서 PID 1 을 확인한다.", "cat /proc/1/cmdline; echo; ls -l /proc/1/exe"],
          ["재부팅해 정상 모드로 돌아온다(init 의 SIGTERM 처리로 재부팅).", "reboot -f"]],
  screen: `Press the [f] key and hit [enter] to enter failsafe mode
Press the [1], [2], [3] or [4] key and hit [enter] to select the debug level
f
- failsafe -
...
BusyBox v1.36.1 ...  (failsafe 배너)
root@(none):/# cat /proc/1/cmdline
/sbin/init
root@(none):/# ls -l /proc/1/exe
lrwxrwxrwx ... /proc/1/exe -> /sbin/init`,
  metric: ["failsafe 진입 여부", "failsafe 에서 PID 1 실행 파일"],
  pass: ["- failsafe - 가 출력되고 쉘을 얻는다.", "failsafe 에서 PID 1 은 /sbin/init 이다(procd 로 교체 전).", "reboot -f 후 정상 부팅된다."],
  restore: ["failsafe 에서 아무 것도 바꾸지 않고 reboot -f 로 빠져나온다."] },
]},
// ───────────────────────── 2
{ cat: 2, name: "상태 머신 전이", intro: "procd 가 EARLY → UBUS → INIT → RUNNING 순서로 상태를 올리고, 각 단계 진입 조건(coldplug 완료, ubus 연결, rcS 완료)이 충족되는지 확인한다. 근거: state.c, procd.c, coldplug.c 해설.",
items: [
{ id: "2-1", t: "상태 전이 순서", cls: "일반", setup: "A",
  purpose: "부팅 로그에서 procd 의 상태 메시지가 정해진 순서로 한 번씩 나오는지 확인한다.",
  basis: "state.c해설(state_enter 의 LOG 메시지), procd.c해설",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "정상 부팅 완료 상태"],
  steps: [["커널 로그에서 procd 상태 메시지를 뽑는다(EARLY~INIT 은 커널 로그).", "dmesg | grep -E 'procd: - (early|ubus|init) -'"],
          ["RUNNING 진입 메시지를 syslog 에서 찾는다(INIT 이후 로그 채널이 syslog 로 바뀜).", "logread | grep 'init complete'"]],
  screen: `[    9.80] procd: - early -
[   10.60] procd: - ubus -
[   10.70] procd: - init -
Fri Nov 27 15:00:21 2026 user.notice procd: - init complete -`,
  metric: ["상태 메시지 출현 순서와 횟수"],
  pass: ["early, ubus, init, init complete 가 이 순서로 각각 한 번 나온다.", "중간에 - shutdown - 이나 재부팅이 없다."] },
{ id: "2-2", t: "부팅 완료 시간", cls: "재부팅 수반", setup: "A",
  purpose: "전원 인가부터 RUNNING(init complete) 까지의 시간을 측정해 기준값을 만든다. 이후 다른 시험의 회귀 판단에 쓴다.",
  basis: "state.c해설(STATE_RUNNING 진입 조건 rcdone)",
  pre: ["콘솔 로그 타임스탬프 기록 켜기"],
  steps: [["보드를 재부팅하고 콘솔 로그를 기록한다.", "reboot"],
          ["부팅 후 커널 기준 시각을 확인한다.", "dmesg | grep -E 'procd: - (early|init) -'; logread | grep 'init complete'"],
          ["uptime 과 init complete 기록 시각으로 커널 시작~RUNNING 시간을 계산한다.", "cat /proc/uptime; date"],
          ["같은 시험을 3회 반복해 평균을 낸다.", "(3회 반복)"]],
  screen: `root@OpenWrt:~# cat /proc/uptime
41.22 150.80
(콘솔 로그 타임스탬프 예: U-Boot 배너 00:00:00, procd: - early - 00:00:15, init complete 00:00:38)`,
  metric: ["커널 시작 ~ init complete 시간(초), 3회 평균", "early ~ ubus 구간(coldplug 시간)"],
  pass: ["3회 모두 init complete 에 도달한다.", "3회 편차가 평균의 20% 이내다.", "기준값(초기 측정 평균)을 결과란에 기록한다. 이후 시험에서 기준값 +50% 를 넘으면 불합격으로 본다."] },
{ id: "2-3", t: "coldplug 완료 후 UBUS 전이", cls: "일반", setup: "A",
  purpose: "EARLY 에서 udevtrigger 실행 후 uevent 가 500ms 조용해지면 UBUS 로 넘어가는지 확인한다.",
  basis: "plug/coldplug.c해설(HOTPLUG_WAIT 500ms, coldplug_complete)",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "2-1 의 로그"],
  steps: [["procd: - early - 와 - ubus - 사이 시간을 계산한다.", "dmesg | grep -E 'procd: - (early|ubus) -'"],
          ["udevtrigger 가 남아 있지 않은지 확인한다.", "pgrep -l udevtrigger || echo none"]],
  screen: `[    9.80] procd: - early -
[   10.60] procd: - ubus -
none`,
  metric: ["early ~ ubus 시간(초)"],
  pass: ["- ubus - 가 나온다(EARLY 에 머물지 않음).", "early ~ ubus 구간이 5초 이내다(잠정 기준).", "udevtrigger 프로세스가 남아 있지 않다."] },
]},
// ───────────────────────── 3
{ cat: 3, name: "inittab·콘솔", intro: "procd 가 /etc/inittab 의 액션(sysinit, shutdown, askconsole)을 해석하고 콘솔 로그인 대기(askfirst)를 띄우는지 확인한다. 근거: inittab.c, askfirst.c, state.c 해설.",
items: [
{ id: "3-1", t: "inittab 내용과 해석", cls: "일반", setup: "A",
  purpose: "이 BSP 의 inittab 이 해설에 적힌 3줄 구성인지 확인하고, 각 줄이 실행되었는지 대조한다.",
  basis: "inittab.c해설(sysinit/shutdown 은 runrc, askconsole 은 askfirst 경유)",
  pre: ["정상 부팅 완료"],
  steps: [["inittab 을 출력한다.", "cat /etc/inittab"],
          ["콘솔(ttyS0)에 붙은 프로세스를 본다(로그인 쉘은 -ash 로 보인다).", "ps w | grep -E 'ttyS0|askfirst|login|-ash' | grep -v grep"]],
  screen: `::sysinit:/etc/init.d/rcS S boot
::shutdown:/etc/init.d/rcS K shutdown
::askconsole:/usr/libexec/login.sh
...
 1234 root      1136 S    /sbin/askfirst /usr/libexec/login.sh   (콘솔 로그인 전)
 1240 root      1140 S    -ash                                    (콘솔 로그인 후)`,
  metric: ["inittab 줄 수와 내용"],
  pass: ["sysinit, shutdown, askconsole 세 액션이 있다.", "콘솔에 로그인 쉘 또는 askfirst 가 떠 있다."] },
{ id: "3-2", t: "콘솔 활성화 프롬프트 (askfirst)", cls: "재부팅 수반", setup: "A",
  purpose: "부팅 후 콘솔에 'Please press Enter to activate this console.' 이 나오고 Enter 로 쉘이 열리는지 확인한다.",
  basis: "utils/askfirst.c해설",
  pre: ["콘솔 로그 기록"],
  steps: [["재부팅한다.", "reboot"],
          ["부팅 후 안내 문구가 나오면 Enter 를 누른다.", "[Enter]"],
          ["쉘 프롬프트를 확인한다.", "echo $0"]],
  screen: `Please press Enter to activate this console.
[Enter]
BusyBox v1.36.1 (...) built-in shell (ash)
 OpenWrt 24.10 ...
root@OpenWrt:~#`,
  metric: ["안내 문구 출현 여부", "Enter 후 쉘까지 시간(초)"],
  pass: ["안내 문구가 나온다.", "Enter 후 2초 이내에 쉘 프롬프트가 나온다."] },
{ id: "3-3", t: "콘솔 쉘 종료 후 재실행 (respawn 500ms)", cls: "일반", setup: "A",
  purpose: "콘솔 쉘을 끝내면 procd 가 약 500ms 뒤 askfirst 를 다시 띄우는지 확인한다.",
  basis: "utils/askfirst.c해설(respawn 500ms, child_exit), inittab.c해설",
  pre: ["시리얼 콘솔 쉘 사용 중"],
  steps: [["콘솔 쉘에서 exit 를 입력한다.", "exit"],
          ["안내 문구가 다시 나오는지 본다.", "(관찰)"],
          ["Enter 로 다시 쉘을 연다.", "[Enter]"]],
  screen: `root@OpenWrt:~# exit
Please press Enter to activate this console.`,
  metric: ["exit 후 안내 문구까지 시간(초)", "5회 반복 시 성공 횟수"],
  pass: ["5회 모두 안내 문구가 다시 나온다.", "다시 나오기까지 2초 이내다."] },
]},
// ───────────────────────── 4
{ cat: 4, name: "rcS·init.d 스크립트 연계", intro: "inittab 의 '/etc/init.d/rcS S boot' 는 파일 실행이 아니라 procd 내부의 rcS() 함수 호출이다. 이 함수가 /etc/rc.d/S* 를 번호 순서로 한 번에 하나씩 boot 인자로 실행하고, 종료 때 K* 를 shutdown 인자로 실행하는지 확인한다. 근거: rcS.c, inittab.c 해설.",
items: [
{ id: "4-1", t: "rc.d 링크와 init.d 스크립트 정합성", cls: "일반", setup: "A",
  purpose: "/etc/rc.d 의 S*/K* 링크가 모두 존재하는 /etc/init.d 스크립트를 가리키는지 확인한다.",
  basis: "rcS.c해설(_rc: glob(\"/etc/rc.d/S*\"))",
  pre: ["정상 부팅 완료"],
  steps: [["rc.d 목록을 출력한다.", "ls -l /etc/rc.d/"],
          ["끊어진 링크를 찾는다.", "for l in /etc/rc.d/[SK]*; do [ -x \"$l\" ] || echo \"BROKEN $l\"; done; echo check-done"],
          ["S, K 링크 개수를 센다.", "ls /etc/rc.d/S* | wc -l; ls /etc/rc.d/K* | wc -l"]],
  screen: `lrwxrwxrwx 1 root root 14 ... S00sysfixtime -> ../init.d/sysfixtime
lrwxrwxrwx 1 root root 13 ... S10boot -> ../init.d/boot
lrwxrwxrwx 1 root root 15 ... S10system -> ../init.d/system
lrwxrwxrwx 1 root root 12 ... S12log -> ../init.d/log
lrwxrwxrwx 1 root root 16 ... S20network -> ../init.d/network
...
lrwxrwxrwx 1 root root 13 ... K90network -> ../init.d/network
check-done`,
  metric: ["S 링크 수, K 링크 수", "끊어진 링크 수"],
  pass: ["BROKEN 출력이 없다(끊어진 링크 0개).", "S, K 링크 수를 결과란에 기록한다(4-2, 4-6 에서 대조)."] },
{ id: "4-2", t: "부팅 시 S* 스크립트 실행 순서", cls: "재부팅 수반", setup: "A",
  purpose: "부팅 때 /etc/rc.d/S* 가 번호 순으로 한 번에 하나씩 boot 인자로 실행되는지 확인한다. procd 디버그 수준 2 이상에서 start/stop 로그가 남는다.",
  basis: "rcS.c해설(q 큐는 한 번에 하나씩 실행, DEBUG(2) \"start %s %s\", \"stop %s %s - took ...\"), initd/preinit.c해설(debug_level)",
  pre: ["4-1 의 S 링크 목록 확보", "콘솔 로그 기록"],
  steps: [["재부팅한다.", "reboot"],
          ["failsafe 안내가 나올 때 2 를 누르고 Enter (디버그 수준 2, 이번 부팅에만 적용).", "2 [Enter]"],
          ["부팅 후 rcS 실행 기록을 뽑는다.", "logread | grep -E 'procd: (start|stop) /etc/rc.d/S'"],
          ["실행 순서를 4-1 의 ls 순서와 대조하고 각 스크립트의 took 시간을 기록한다.", "logread | grep -E 'stop /etc/rc.d/S.* took' > /tmp/rcs_boot.txt; cat /tmp/rcs_boot.txt"]],
  screen: `... procd: start /etc/rc.d/S00sysfixtime boot
... procd: stop /etc/rc.d/S00sysfixtime boot - took 0.012345678s
... procd: start /etc/rc.d/S10boot boot
... procd: stop /etc/rc.d/S10boot boot - took 1.234567890s
... procd: start /etc/rc.d/S10system boot
...`,
  metric: ["실행된 S 스크립트 수(4-1 의 S 링크 수와 대조)", "순서 일치 여부", "start~stop 겹침 여부", "가장 오래 걸린 스크립트와 시간"],
  pass: ["실행된 수가 S 링크 수와 같다.", "실행 순서가 파일 이름 정렬 순서와 같다.", "앞 스크립트의 stop 이 나온 뒤에 다음 start 가 나온다(동시 실행 없음).", "인자가 모두 boot 이다."],
  note: "디버그 수준 선택 문구가 이 BSP 의 preinit 에 없으면, 이 항목은 '스크립트 출력 로그(4-3)'와 '서비스 실행 상태(5-1)'로 대체 판정하고 비고에 적는다." },
{ id: "4-3", t: "스크립트 출력의 로그 기록", cls: "설정 변경", setup: "B",
  purpose: "rc 스크립트가 표준 출력에 쓴 내용이 '스크립트경로: 출력' 형식으로 syslog 에 남는지 확인한다.",
  basis: "rcS.c해설(pipe_cb: ULOG_NOTE(\"%s: %s\", file, str))",
  pre: ["부록 A 의 시험 스크립트 zzecho 설치"],
  steps: [["출력용 시험 스크립트를 만든다.", "printf '#!/bin/sh\\necho \"rcs-echo-test arg=$1\"\\n' > /etc/init.d/zzecho; chmod +x /etc/init.d/zzecho; ln -s ../init.d/zzecho /etc/rc.d/S98zzecho"],
          ["재부팅한다.", "reboot"],
          ["로그를 확인한다.", "logread | grep rcs-echo-test"],
          ["시험 스크립트를 지운다.", "rm /etc/rc.d/S98zzecho /etc/init.d/zzecho"]],
  screen: `... user.notice procd: /etc/rc.d/S98zzecho: rcs-echo-test arg=boot`,
  metric: ["로그 기록 여부와 형식"],
  pass: ["'/etc/rc.d/S98zzecho: rcs-echo-test arg=boot' 형식의 줄이 있다."],
  restore: ["rm /etc/rc.d/S98zzecho /etc/init.d/zzecho"] },
{ id: "4-4", t: "S* 완료 후 RUNNING 전이", cls: "일반", setup: "A",
  purpose: "마지막 S 스크립트가 끝난 뒤 rcdone 으로 RUNNING(init complete)에 들어가는지 확인한다.",
  basis: "inittab.c해설(runrc, rcdone), state.c해설",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "4-2 의 디버그 로그(가능할 때)"],
  steps: [["마지막 S 스크립트 stop 과 init complete 의 순서를 본다.", "logread | grep -E 'stop /etc/rc.d/S|init complete' | tail -3"]],
  screen: `... procd: stop /etc/rc.d/S99urandom_seed boot - took 0.05s
... procd: - init complete -`,
  metric: ["마지막 stop 과 init complete 사이 시간"],
  pass: ["init complete 가 마지막 S 스크립트 stop 뒤에 나온다.", "init complete 가 한 번만 나온다."] },
{ id: "4-5", t: "enable/disable 과 재부팅 반영", cls: "재부팅 수반", setup: "B",
  purpose: "/etc/init.d/<서비스> enable 이 rc.d 링크를 만들고 다음 부팅에서 실행되며, disable 이 링크를 지우는지 확인한다.",
  basis: "rcS.c해설, service/service.c해설(서비스 등록 흐름)",
  pre: ["부록 A 의 procdtest 스크립트 설치(기본 모드)"],
  steps: [["enable 하고 링크를 확인한다.", "/etc/init.d/procdtest enable; ls -l /etc/rc.d/ | grep procdtest"],
          ["재부팅 후 실행 여부를 본다.", "reboot\n(부팅 후) ubus call service list '{\"name\":\"procdtest\"}'"],
          ["disable 하고 링크가 지워졌는지 본다.", "/etc/init.d/procdtest disable; ls /etc/rc.d/ | grep procdtest || echo no-link"],
          ["재부팅 후 실행되지 않는지 본다.", "reboot\n(부팅 후) ubus call service list '{\"name\":\"procdtest\"}'"]],
  screen: `lrwxrwxrwx ... S99procdtest -> ../init.d/procdtest
{ "procdtest": { "instances": { "instance1": { "running": true, "pid": 2345, ... } } } }
no-link
{ }`,
  metric: ["enable/disable 후 링크 상태", "재부팅 후 실행 상태"],
  pass: ["enable 후 S99procdtest 링크가 생기고 재부팅 후 running: true 다.", "disable 후 링크가 없고 재부팅 후 목록에 없다."] },
{ id: "4-6", t: "종료 시 K* 스크립트 실행과 15초 제한", cls: "재부팅 수반", setup: "A",
  purpose: "재부팅 때 /etc/rc.d/K* 가 shutdown 인자로 실행되고, 오래 걸리는 스크립트는 15초 뒤 취소(10초 뒤 강제 종료)되어 재부팅이 계속되는지 확인한다.",
  basis: "rcS.c해설(stop, shutdown 에 run_timeout 15000, cancel_timeout 10000), state.c해설(SHUTDOWN 에서 콘솔로 출력 전환)",
  pre: ["콘솔 로그 타임스탬프 켜기"],
  steps: [["콘솔에 직접 쓰는 K 스크립트 2개를 만든다(하나는 60초 대기).", "printf '#!/bin/sh\\necho \"K-TEST start $1 $(cut -d. -f1 /proc/uptime)\" > /dev/console\\n' > /etc/init.d/zzk1\nprintf '#!/bin/sh\\necho \"K-HANG start $(cut -d. -f1 /proc/uptime)\" > /dev/console; sleep 60\\n' > /etc/init.d/zzk2\nchmod +x /etc/init.d/zzk1 /etc/init.d/zzk2\nln -s ../init.d/zzk1 /etc/rc.d/K01zzk1; ln -s ../init.d/zzk2 /etc/rc.d/K02zzk2"],
          ["재부팅하며 콘솔을 관찰한다.", "reboot"],
          ["K-HANG start 시각과 다음 K 스크립트(K10 이후) 또는 reboot 메시지 시각의 차이를 잰다.", "(콘솔 로그 타임스탬프로 계산)"],
          ["부팅 후 시험 스크립트를 지운다.", "rm /etc/rc.d/K01zzk1 /etc/rc.d/K02zzk2 /etc/init.d/zzk1 /etc/init.d/zzk2"]],
  screen: `procd: - shutdown -
K-TEST start shutdown 512
K-HANG start 512
   (약 15초 대기)
...                       <- 다음 K 스크립트 진행
reboot: Restarting system`,
  metric: ["K 스크립트 인자", "K-HANG 시작~다음 진행까지 시간(초)"],
  pass: ["K-TEST 에 인자 shutdown 이 찍힌다.", "K-HANG 은 15~25초 안에 끊기고 재부팅이 진행된다(60초를 다 기다리지 않음).", "재부팅 후 정상 부팅된다."],
  restore: ["rm /etc/rc.d/K01zzk1 /etc/rc.d/K02zzk2 /etc/init.d/zzk1 /etc/init.d/zzk2 (지우지 않으면 매 재부팅마다 15초 이상 지연된다)"] },
{ id: "4-7", t: "오류·실행 불가 스크립트가 있을 때 부팅 지속", cls: "재부팅 수반", setup: "A",
  purpose: "S 스크립트 하나가 오류로 끝나거나 실행 권한이 없어도 나머지 스크립트와 부팅이 계속되는지 확인한다.",
  basis: "rcS.c해설(q_initd_run: execlp 실패 시 exit(1)), inittab.c해설(rcS 반환값과 rcdone)",
  pre: ["부록 A 의 procdtest 를 enable 해 둔다(S99, 뒤쪽 스크립트 실행 확인용)"],
  steps: [["오류로 끝나는 스크립트와 실행 권한 없는 스크립트를 만든다.", "printf '#!/bin/sh\\necho bad-script-run\\nexit 1\\n' > /etc/init.d/zzbad; chmod +x /etc/init.d/zzbad\nprintf '#!/bin/sh\\necho noexec\\n' > /etc/init.d/zznoexec; chmod -x /etc/init.d/zznoexec\nln -s ../init.d/zzbad /etc/rc.d/S96zzbad; ln -s ../init.d/zznoexec /etc/rc.d/S97zznoexec"],
          ["재부팅한다.", "reboot"],
          ["부팅 완료와 뒤 스크립트 실행을 본다.", "logread | grep -E 'bad-script-run|init complete'; ubus call service list '{\"name\":\"procdtest\"}'"],
          ["시험 스크립트를 지우고 procdtest 를 disable 한다.", "rm /etc/rc.d/S96zzbad /etc/rc.d/S97zznoexec /etc/init.d/zzbad /etc/init.d/zznoexec; /etc/init.d/procdtest disable"]],
  screen: `... procd: /etc/rc.d/S96zzbad: bad-script-run
... procd: - init complete -
{ "procdtest": { "instances": { "instance1": { "running": true ... } } } }`,
  metric: ["init complete 도달 여부", "S99procdtest 실행 여부"],
  pass: ["init complete 에 도달한다.", "S99procdtest 가 실행 중이다.", "콘솔 로그인이 가능하다."],
  restore: ["rm /etc/rc.d/S96zzbad /etc/rc.d/S97zznoexec /etc/init.d/zzbad /etc/init.d/zznoexec"] },
]},
// ───────────────────────── 5
{ cat: 5, name: "서비스 관리 (service, instance, respawn)", intro: "procd 의 service 객체와 인스턴스 관리(시작, 정지, 재시작, 갱신, respawn, 크래시 루프 판정, 출력 로그, 종료 승급, trigger)를 확인한다. 대부분 부록 A 의 시험 서비스 procdtest 로 수행해 운영 서비스에 영향을 주지 않는다. 근거: service.c, instance.c, trigger.c, watch.c 해설.",
items: [
{ id: "5-1", t: "service 객체와 서비스 목록", cls: "일반", setup: "B",
  purpose: "ubus 에 service 객체와 12개 메서드가 있고, 운영 서비스가 실행 상태로 보이는지 확인한다.",
  basis: "service/service.c해설(메서드 표)",
  pre: ["SSH 또는 콘솔 접속"],
  steps: [["service 객체의 메서드를 본다.", "ubus -v list service"],
          ["서비스 목록을 본다.", "ubus call service list | head -60"],
          ["실행 중이 아닌 인스턴스를 찾는다.", "ubus call service list | grep -B3 '\"running\": false' || echo all-running"]],
  screen: `'service' @1a2b3c4d
	"set":{"name":"String","script":"String","instances":"Table",...}
	"add":{...}
	"list":{"name":"String","verbose":"Boolean"}
	"delete":{"name":"String","instance":"String"}
	"signal":{...}  "update_start":{...}  "update_complete":{...}
	"event":{...}  "validate":{...}  "get_data":{...}  "state":{...}  "watchdog":{...}
{
	"dnsmasq": { "instances": { "dnsmasq.cfg01411c": { "running": true, "pid": 2210, ...
	"dropbear": { ...
	"log": { ...
	"network": { ...
	"rpcd": { ...
	"ubus": { "instances": { "instance1": { "running": true, "pid": 1002, ...`,
  metric: ["service 메서드 수", "running:false 인스턴스 수"],
  pass: ["메서드 12개(set, add, list, delete, signal, update_start, update_complete, event, validate, get_data, state, watchdog)가 모두 있다.", "ubus, log, network 등 핵심 서비스가 running: true 다.", "all-running 이 나오거나, running:false 인스턴스가 있다면 사유를 비고에 적는다."] },
{ id: "5-2", t: "init.d start / stop", cls: "설정 변경", setup: "B",
  purpose: "init.d 스크립트로 서비스를 시작, 정지할 때 procd 가 인스턴스를 만들고 지우는지 확인한다.",
  basis: "service/service.c해설(add/set, delete), service/instance.c해설(instance_start, instance_stop)",
  pre: ["부록 A 의 procdtest 설치(기본 모드)"],
  steps: [["시작하고 상태를 본다.", "/etc/init.d/procdtest start; sleep 1; ubus call service list '{\"name\":\"procdtest\"}'; pgrep -f hello-procd"],
          ["정지하고 상태를 본다.", "/etc/init.d/procdtest stop; sleep 1; ubus call service list '{\"name\":\"procdtest\"}'; pgrep -f hello-procd || echo stopped"]],
  screen: `{ "procdtest": { "instances": { "instance1": { "running": true, "pid": 3101,
     "command": [ "/bin/sh", "-c", "while true; do echo \\"hello-procd ..." ], ... } } } }
3101
{ }
stopped`,
  metric: ["start 후 running 까지 시간", "stop 후 프로세스 소멸 여부"],
  pass: ["start 1초 후 running: true 이고 pid 가 있다.", "stop 1초 후 목록이 비고 프로세스가 없다."] },
{ id: "5-3", t: "restart 와 reload (설정 비교)", cls: "설정 변경", setup: "B",
  purpose: "restart 는 새 프로세스로 바꾸고, 설정이 같은 reload 는 프로세스를 그대로 두는지 확인한다(procd 의 인스턴스 비교 동작).",
  basis: "service/instance.c해설(갱신 때의 비교, instance_config_changed), utils/utils.c해설(blobmsg_list_equal)",
  pre: ["procdtest 실행 중"],
  steps: [["PID 를 기록하고 restart 한다.", "P1=$(pgrep -f hello-procd); /etc/init.d/procdtest restart; sleep 1; P2=$(pgrep -f hello-procd); echo $P1 $P2"],
          ["설정 변경 없이 reload 한다.", "/etc/init.d/procdtest reload; sleep 1; P3=$(pgrep -f hello-procd); echo $P2 $P3"],
          ["환경변수를 바꾸고 reload 한다.", "echo zzzz > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P4=$(pgrep -f hello-procd); echo $P3 $P4; tr '\\0' '\\n' < /proc/$P4/environ | grep FOO"]],
  screen: `3101 3150          <- restart: PID 바뀜
3150 3150          <- 같은 설정 reload: PID 유지
3150 3188          <- 설정 변경 reload: PID 바뀜
FOO=zzzz`,
  metric: ["각 단계 전후 PID"],
  pass: ["restart 후 PID 가 바뀐다.", "같은 설정 reload 후 PID 가 같다.", "설정을 바꾼 reload 후 PID 가 바뀌고 FOO=zzzz 다."],
  restore: ["rm -f /tmp/procdtest.foo"] },
{ id: "5-4", t: "respawn (강제 종료 후 자동 재시작)", cls: "설정 변경", setup: "B",
  purpose: "respawn 이 설정된 인스턴스를 kill -9 로 죽이면 respawn timeout(이 시험은 5초) 뒤 다시 시작되는지 확인한다.",
  basis: "service/instance.c해설(instance_exit, 기본 respawn {3600, 5, 5}, respawn_timeout × 1000ms 타이머)",
  pre: ["procdtest 실행 중(기본 모드: respawn 3600 5 5)"],
  steps: [["respawn 설정을 확인한다.", "ubus call service list '{\"name\":\"procdtest\",\"verbose\":true}' | grep -A4 respawn"],
          ["프로세스를 죽이고 시각을 기록한다.", "P1=$(pgrep -f hello-procd); kill -9 $P1; date +%T"],
          ["1초 간격으로 새 PID 가 생길 때까지 본다.", "for i in $(seq 1 10); do sleep 1; echo \"$(date +%T) $(pgrep -f hello-procd)\"; done"],
          ["로그를 본다.", "logread | tail -5"]],
  screen: `"respawn": { "threshold": 3600, "timeout": 5, "retry": 5 }
15:10:00
15:10:01
...
15:10:05 3240      <- 약 5초 뒤 새 PID`,
  metric: ["kill ~ 새 PID 출현 시간(초)"],
  pass: ["새 PID 가 나타난다.", "재시작까지 시간이 5±1초다."] },
{ id: "5-5", t: "크래시 루프 판정과 중단", cls: "설정 변경", setup: "B",
  purpose: "짧게 실행되고 죽는 인스턴스가 retry 횟수를 넘으면 procd 가 재시작을 멈추고 실패로 처리하는지 확인한다.",
  basis: "service/instance.c해설(respawn_count > retry 이면 crash loop, halt=1, instance.fail)",
  pre: ["procdtest 를 crash 모드로 설정(respawn 3600 1 3: 1초 실행 후 exit 1, 1초 뒤 재시작, 3회 초과 시 중단)"],
  steps: [["crash 모드로 시작한다.", "echo crash > /tmp/procdtest.mode; /etc/init.d/procdtest restart"],
          ["20초 기다린 뒤 로그와 상태를 본다.", "sleep 20; logread | grep -i 'crash loop'; ubus call service list '{\"name\":\"procdtest\"}'"],
          ["기본 모드로 되돌린다.", "rm /tmp/procdtest.mode; /etc/init.d/procdtest restart"]],
  screen: `... daemon.info procd: Instance procdtest::instance1 s in a crash loop 4 crashes, 1 seconds since last crash
{ "procdtest": { "instances": { "instance1": { "running": false, ... } } } }`,
  metric: ["crash loop 판정까지 재시작 횟수", "판정 후 재시작 중단 여부"],
  pass: ["crash loop 로그가 한 번 나온다.", "판정 후 running: false 로 남고 더 이상 재시작하지 않는다(30초 관찰).", "기본 모드 restart 로 다시 실행된다."],
  note: "해설(instance.c)에 따르면 로그 문구에 's in a crash loop' 처럼 서비스 이름 뒤 's' 가 붙어 나올 수 있다. 문구가 다르면 그대로 기록한다." },
{ id: "5-6", t: "stdout/stderr 로그 전달", cls: "설정 변경", setup: "B",
  purpose: "stdout, stderr 를 켠 인스턴스의 출력이 syslog(logread)에 기록되는지 확인한다.",
  basis: "service/instance.c해설(stdout, stderr 파이프 → syslog, facility 기본 LOG_DAEMON)",
  pre: ["procdtest 기본 모드 실행 중(5초마다 hello-procd 출력)"],
  steps: [["로그를 본다.", "logread | grep hello-procd | tail -3"],
          ["실시간으로 2개 이상 들어오는지 본다(Ctrl-C 로 종료).", "logread -f | grep hello-procd"]],
  screen: `... daemon.info sh[3240]: hello-procd FOO=abcd
... daemon.info sh[3240]: hello-procd FOO=abcd`,
  note: "로그 식별자는 서비스 이름(procdtest)이 아니라 실행 파일 이름(sh)과 PID 로 기록된다(261127 실측).",
  metric: ["10초 동안 기록된 줄 수"],
  pass: ["hello-procd 줄이 5초 간격으로 기록된다(10초에 2줄 이상).", "facility 는 daemon 이다."] },
{ id: "5-7", t: "정지 시 SIGTERM → SIGKILL 승급 (term_timeout)", cls: "설정 변경", setup: "B",
  purpose: "SIGTERM 을 무시하는 프로세스를 정지하면 term_timeout(이 시험은 3초) 뒤 SIGKILL 로 끝나는지 확인한다.",
  basis: "service/instance.c해설(term_timeout 기본 5초, SIGTERM 후 SIGKILL 승급)",
  pre: ["procdtest 를 ignore_term 모드로 설정"],
  steps: [["ignore_term 모드로 시작한다.", "echo ignore_term > /tmp/procdtest.mode; /etc/init.d/procdtest restart; sleep 1; P=$(pgrep -f 'trap'); echo $P"],
          ["정지하고 프로세스가 사라질 때까지 1초마다 본다.", "date +%T; /etc/init.d/procdtest stop; for i in $(seq 1 8); do sleep 1; echo \"$(date +%T) $(ls -d /proc/$P 2>/dev/null)\"; done"],
          ["기본 모드로 되돌린다.", "rm /tmp/procdtest.mode"]],
  screen: `15:20:00
15:20:01 /proc/3301
15:20:02 /proc/3301
15:20:03            <- 약 3초 뒤 사라짐`,
  metric: ["stop ~ 프로세스 소멸 시간(초)"],
  pass: ["프로세스가 3±1초 안에 사라진다.", "8초 뒤에도 남아 있으면 불합격."] },
{ id: "5-8", t: "환경·사용자 지정 적용", cls: "설정 변경", setup: "B",
  purpose: "인스턴스 설정의 env 가 실제 프로세스 환경에 들어가는지 확인한다.",
  basis: "service/instance.c해설(env, user, limits 적용)",
  pre: ["procdtest 기본 모드 실행 중"],
  steps: [["프로세스 환경을 본다.", "P=$(pgrep -f hello-procd); tr '\\0' '\\n' < /proc/$P/environ | grep FOO"],
          ["프로세스 사용자와 부모를 본다.", "grep -E '^(Uid|PPid)' /proc/$P/status"]],
  screen: `FOO=abcd
Uid:	0	0	0	0
PPid:	1`,
  metric: ["FOO 값", "PPid"],
  pass: ["FOO=abcd 다.", "PPid 가 1(procd)이다."] },
{ id: "5-9", t: "설정 trigger (reload_config)", cls: "설정 변경", setup: "B",
  purpose: "UCI 설정을 바꾸고 reload_config 를 실행하면 procd 의 trigger 가 해당 서비스를 다시 읽게 하는지 확인한다(system 서비스의 호스트 이름).",
  basis: "service/trigger.c해설(config.change 이벤트 → 규칙 실행), service/watch.c해설",
  pre: ["현재 호스트 이름 기록: uci get system.@system[0].hostname"],
  steps: [["호스트 이름을 바꾸고 commit 한다(아직 적용 전).", "OLD=$(uci get system.@system[0].hostname); uci set system.@system[0].hostname=procdtest; uci commit system; cat /proc/sys/kernel/hostname"],
          ["reload_config 를 실행하고 적용을 본다.", "reload_config; sleep 3; cat /proc/sys/kernel/hostname"],
          ["되돌린다.", "uci set system.@system[0].hostname=$OLD; uci commit system; reload_config"]],
  screen: `OpenWrt
procdtest`,
  metric: ["reload_config 후 호스트 이름 반영 시간"],
  pass: ["reload_config 전에는 이전 이름, 3초 안에 procdtest 로 바뀐다.", "되돌린 뒤 원래 이름이 된다."],
  restore: ["uci set system.@system[0].hostname=<원래 이름>; uci commit system; reload_config"] },
]},
// ───────────────────────── 6
{ cat: 6, name: "장치 이벤트 (hotplug, coldplug, 펌웨어 로딩)", intro: "procd 내장 hotplug 가 커널 uevent 를 받아 /etc/hotplug.json 규칙대로 장치 노드를 만들고 지우며, /etc/hotplug.d 스크립트를 실행하는지 확인한다. 근거: plug/hotplug.c, coldplug.c, udevtrigger.c, hotplug-dispatch.c 해설.",
items: [
{ id: "6-1", t: "coldplug 장치 노드 생성", cls: "일반", setup: "A",
  purpose: "부팅 시 udevtrigger 로 다시 일어난 uevent 로 /sys 의 장치마다 /dev 노드가 만들어졌는지 확인한다.",
  basis: "plug/coldplug.c해설, plug/udevtrigger.c해설, plug/hotplug.c해설(makedev)",
  pre: ["정상 부팅 완료"],
  steps: [["주요 노드를 본다.", "ls -l /dev/console /dev/null /dev/ttyS0 /dev/watchdog /dev/mmcblk0 2>&1"],
          ["/sys 에 있는 장치 중 /dev 노드가 없는 것을 찾는다.", "for u in /sys/class/*/*/uevent /sys/block/*/uevent; do n=$(grep ^DEVNAME= $u 2>/dev/null | cut -d= -f2); [ -n \"$n\" ] && [ ! -e /dev/$n ] && echo MISSING $n; done; echo scan-done"]],
  screen: `crw-------  1 root root   5,   1 ... /dev/console
crw-rw-rw-  1 root root   1,   3 ... /dev/null
crw-rw----  1 root dialout 4, 64 ... /dev/ttyS0
crw-------  1 root root  10, 130 ... /dev/watchdog
brw-------  1 root root 179,   0 ... /dev/mmcblk0
scan-done`,
  metric: ["MISSING 노드 수"],
  pass: ["주요 노드가 모두 있다.", "MISSING 이 0개다(있으면 장치명을 비고에 적고 hotplug.json 규칙 대상인지 확인)."] },
{ id: "6-2", t: "USB 저장장치 삽입·제거", cls: "일반", setup: "C",
  purpose: "실행 중 USB 저장장치를 꽂고 빼면 /dev/sd* 노드가 생기고 지워지는지 확인한다.",
  basis: "plug/hotplug.c해설(makedev, rm 처리기)",
  pre: ["FAT32 로 포맷한 USB 메모리 준비", "SSH 로 접속해 로그 관찰"],
  steps: [["로그 관찰을 시작한다.", "logread -f &"],
          ["USB 메모리를 꽂고 3초 뒤 노드를 본다.", "sleep 3; ls -l /dev/sd*"],
          ["USB 메모리를 빼고 3초 뒤 노드를 본다.", "sleep 3; ls /dev/sd* 2>&1"],
          ["3회 반복한다.", "(반복)"]],
  screen: `kernel: usb 1-1: new high-speed USB device number 2 using xhci-mtk
kernel: sd 0:0:0:0: [sda] 15633408 512-byte logical blocks
kernel:  sda: sda1
brw-------  1 root root 8, 0 ... /dev/sda
brw-------  1 root root 8, 1 ... /dev/sda1
(제거 후)
ls: /dev/sd*: No such file or directory`,
  metric: ["삽입 후 노드 생성 시간", "제거 후 노드 삭제 여부", "3회 성공 횟수"],
  pass: ["3회 모두 삽입 3초 안에 /dev/sda, /dev/sda1 이 생긴다.", "3회 모두 제거 3초 안에 노드가 사라진다."] },
{ id: "6-3", t: "/etc/hotplug.d 스크립트 실행 (실장치)", cls: "설정 변경", setup: "C",
  purpose: "uevent 에 따라 /etc/hotplug.d/<subsystem>/ 의 스크립트가 환경변수와 함께 실행되는지 확인한다.",
  basis: "plug/hotplug.c해설(exec → /sbin/hotplug-call), hotplug-dispatch.c해설",
  pre: ["USB 메모리 준비"],
  steps: [["기록용 스크립트를 만든다.", "mkdir -p /etc/hotplug.d/block; printf 'logger -t hp-test \"block ACTION=$ACTION DEVNAME=$DEVNAME\"\\n' > /etc/hotplug.d/block/99-hptest"],
          ["USB 메모리를 꽂았다가 뺀다.", "(삽입 → 5초 → 제거)"],
          ["로그를 본다.", "logread | grep hp-test"],
          ["스크립트를 지운다.", "rm /etc/hotplug.d/block/99-hptest"]],
  screen: `... user.notice hp-test: block ACTION=add DEVNAME=sda
... user.notice hp-test: block ACTION=add DEVNAME=sda1
... user.notice hp-test: block ACTION=remove DEVNAME=sda1
... user.notice hp-test: block ACTION=remove DEVNAME=sda`,
  metric: ["add/remove 기록 수"],
  pass: ["sda, sda1 의 add 와 remove 가 모두 기록된다."],
  restore: ["rm /etc/hotplug.d/block/99-hptest"] },
{ id: "6-4", t: "hotplug.<subsys> ubus 디스패치", cls: "설정 변경", setup: "B",
  purpose: "ubus 의 hotplug.<subsys> call 메서드가 해당 디렉터리 스크립트를 넘겨준 환경으로 실행하고, PATH, LD_* 를 거르는지 확인한다.",
  basis: "hotplug-dispatch.c해설(hotplug_call, env 필터, '. /lib/functions.sh' 후 스크립트 실행)",
  pre: ["ubus list | grep hotplug 로 객체 확인"],
  steps: [["객체 목록을 본다.", "ubus list | grep '^hotplug\\.'"],
          ["iface 디렉터리에 기록용 스크립트를 만든다.", "mkdir -p /etc/hotplug.d/iface; printf 'logger -t hpd-test \"A=$ACTION I=$INTERFACE LDP=$LD_PRELOAD\"\\n' > /etc/hotplug.d/iface/99-hpdtest"],
          ["ubus 로 호출한다.", "ubus call hotplug.iface call '{\"env\":[\"ACTION=ifup\",\"INTERFACE=testif\",\"LD_PRELOAD=/tmp/x.so\"]}'; sleep 1; logread | grep hpd-test"],
          ["스크립트를 지운다.", "rm /etc/hotplug.d/iface/99-hpdtest"]],
  screen: `hotplug.block
hotplug.iface
hotplug.net
hotplug.ntp
...
... user.notice hpd-test: A=ifup I=testif LDP=`,
  metric: ["스크립트 실행 여부", "LD_PRELOAD 차단 여부"],
  pass: ["hotplug.iface 객체가 있다.", "A=ifup I=testif 가 기록된다.", "LDP= 가 비어 있다(LD_ 변수 차단)."],
  note: "이 호출은 실제 iface 스크립트(/etc/hotplug.d/iface/* 의 다른 파일)도 함께 실행한다. INTERFACE=testif 는 존재하지 않는 이름이라 영향은 작지만, 운영 중인 보드라면 비고에 적는다.",
  restore: ["rm /etc/hotplug.d/iface/99-hpdtest"] },
{ id: "6-5", t: "펌웨어 로딩", cls: "일반", setup: "A",
  purpose: "Wi-Fi 등 펌웨어가 필요한 드라이버가 부팅 중 펌웨어를 정상 적재했는지 확인한다. 커널이 사용자 공간 도우미(FW_LOADER_USER_HELPER)를 쓰는 경우에만 procd 의 load-firmware 가 동작하므로 그 설정도 확인한다.",
  basis: "plug/hotplug.c해설(handle_firmware: /sys/<DEVPATH>/loading, data), initd/preinit.c해설(hotplug-preinit.json 의 펌웨어 처리)",
  pre: ["정상 부팅 완료"],
  steps: [["커널의 사용자 공간 펌웨어 도우미 설정을 본다.", "zcat /proc/config.gz 2>/dev/null | grep FW_LOADER_USER_HELPER || echo no-config.gz"],
          ["펌웨어 관련 커널 메시지를 본다.", "dmesg | grep -iE 'firmware|mt79' | head -20"],
          ["실패 메시지를 찾는다.", "dmesg | grep -iE 'firmware.*(fail|error)|direct firmware load .* failed' || echo no-fail"],
          ["무선 장치가 올라왔는지 본다.", "ls /sys/class/ieee80211/"]],
  screen: `# CONFIG_FW_LOADER_USER_HELPER is not set
mt7996e 0000:01:00.0: WM Firmware Version: ____000000, Build Time: 2024...
mt7996e 0000:01:00.0: WA Firmware Version: ...
no-fail
phy0  phy1  phy2`,
  metric: ["펌웨어 적재 실패 메시지 수", "ieee80211 phy 수"],
  pass: ["펌웨어 실패 메시지가 없다.", "무선 phy 가 보드 사양 수만큼 있다.", "USER_HELPER 가 꺼져 있으면 procd load-firmware 경로는 '해당 없음' 으로 판정하고 커널 직접 적재 결과만 기록한다."] },
]},
// ───────────────────────── 7
{ cat: 7, name: "버튼", intro: "button 서브시스템 uevent 를 받아 /etc/rc.button/<버튼> 스크립트를 실행하고, 스크립트 종료 코드 N 으로 'N초 뒤 timeout 재실행' 을 예약하는지 확인한다. 기본 reset 스크립트는 길게 누르면 공장 초기화를 하므로, 동작 확인은 기록용 스크립트로 바꿔서 한다. 근거: plug/hotplug.c 해설(button 처리 흐름).",
items: [
{ id: "7-1", t: "버튼 이벤트 수신 (기록용 스크립트)", cls: "설정 변경", setup: "D",
  purpose: "버튼을 누르고 뗄 때 pressed, released 이벤트와 누른 시간(SEEN)이 스크립트에 전달되는지 확인한다.",
  basis: "plug/hotplug.c해설(규칙 [\"button\", \"/etc/rc.button/%BUTTON%\"], handle_button_start)",
  pre: ["보드의 버튼 이름 확인: ls /etc/rc.button/", "원본 백업: cp -a /etc/rc.button /root/rc.button.orig"],
  steps: [["reset 스크립트를 기록용으로 바꾼다.", "cp -a /etc/rc.button /root/rc.button.orig\nprintf '#!/bin/sh\\nlogger -t btn-test \"BUTTON=$BUTTON ACTION=$ACTION SEEN=$SEEN\"\\nexit 0\\n' > /etc/rc.button/reset; chmod +x /etc/rc.button/reset"],
          ["reset 버튼을 짧게(1초 미만) 누른다.", "(버튼 조작)"],
          ["reset 버튼을 3초 누르고 뗀다.", "(버튼 조작)"],
          ["로그를 본다.", "logread | grep btn-test"]],
  screen: `... btn-test: BUTTON=reset ACTION=pressed SEEN=
... btn-test: BUTTON=reset ACTION=released SEEN=0
... btn-test: BUTTON=reset ACTION=pressed SEEN=
... btn-test: BUTTON=reset ACTION=released SEEN=3`,
  metric: ["pressed/released 기록 쌍 수", "SEEN 값과 실제 누른 시간 차"],
  pass: ["누를 때마다 pressed, released 가 한 쌍씩 기록된다.", "3초 누름의 SEEN 이 3±1 이다.", "재부팅이나 초기화가 일어나지 않는다."],
  restore: ["rm -rf /etc/rc.button; cp -a /root/rc.button.orig /etc/rc.button"] },
{ id: "7-2", t: "버튼 timeout 재실행 (종료 코드 N)", cls: "설정 변경", setup: "D",
  purpose: "스크립트가 pressed 에서 종료 코드 N 을 돌려주면 버튼을 계속 누르고 있을 때 N초 뒤 ACTION=timeout 으로 다시 실행되는지 확인한다.",
  basis: "plug/hotplug.c해설(handle_button_complete, handle_button_timeout, ACTION=timeout, SEEN=N)",
  pre: ["7-1 의 백업 완료"],
  steps: [["pressed 에서 exit 2 를 하는 스크립트로 바꾼다.", "printf '#!/bin/sh\\nlogger -t btn-test \"ACTION=$ACTION SEEN=$SEEN\"\\n[ \"$ACTION\" = pressed ] && exit 2\\nexit 0\\n' > /etc/rc.button/reset; chmod +x /etc/rc.button/reset"],
          ["reset 버튼을 5초 누르고 뗀다.", "(버튼 조작)"],
          ["로그를 본다.", "logread | grep btn-test | tail -4"],
          ["원본을 복구한다.", "rm -rf /etc/rc.button; cp -a /root/rc.button.orig /etc/rc.button"]],
  screen: `... btn-test: ACTION=pressed SEEN=
... btn-test: ACTION=timeout SEEN=2      <- 약 2초 뒤
... btn-test: ACTION=released SEEN=5`,
  metric: ["pressed ~ timeout 간격(초)"],
  pass: ["timeout 이 한 번 기록되고 SEEN=2 다.", "pressed 와 timeout 사이가 2±1초다.", "2초 안에 떼면 timeout 이 기록되지 않는다(추가 확인)."],
  restore: ["rm -rf /etc/rc.button; cp -a /root/rc.button.orig /etc/rc.button"] },
{ id: "7-3", t: "reset 버튼 짧게 → 재부팅 (원본 스크립트)", cls: "재부팅 수반", setup: "D",
  purpose: "원본 reset 스크립트에서 짧게 누름이 재부팅으로 이어지는지 확인한다.",
  basis: "plug/hotplug.c해설(button 처리), 분류 10(재부팅 경로)",
  pre: ["원본 /etc/rc.button/reset 복구 확인: diff /etc/rc.button/reset /root/rc.button.orig/reset", "원본 스크립트 내용 확인: cat /etc/rc.button/reset (짧게/길게 기준 시간 기록)"],
  steps: [["원본 스크립트의 판단 기준을 기록한다.", "cat /etc/rc.button/reset"],
          ["reset 버튼을 1초 미만 누르고 뗀다.", "(버튼 조작)"],
          ["콘솔에서 재부팅 메시지를 본다.", "(관찰)"]],
  screen: `procd: - shutdown -
...
reboot: Restarting system`,
  metric: ["버튼 뗌 ~ 재부팅 시작 시간"],
  pass: ["5초 안에 - shutdown - 이 나오고 재부팅된다.", "설정이 유지된 채 정상 부팅된다."] },
{ id: "7-4", t: "reset 버튼 길게 → 공장 초기화 (원본 스크립트)", cls: "파괴적", setup: "D",
  purpose: "원본 reset 스크립트에서 길게 누름이 설정 초기화(firstboot)로 이어지는지 확인한다. 설정이 모두 지워진다.",
  basis: "plug/hotplug.c해설(button 처리), /etc/rc.button/reset(원본 스크립트)",
  pre: ["4장 공통 백업 B-1(설정 백업)을 PC 로 받아 둔다", "SSH 키, 네트워크 설정 등 복구할 설정 목록 기록"],
  backup: ["sysupgrade -b /tmp/backup-$(date +%Y%m%d).tar.gz", "PC: scp -O root@192.168.1.1:/tmp/backup-*.tar.gz .", "부록 A 시험 파일은 초기화로 지워지므로 PC 에 원본 보관"],
  steps: [["원본 스크립트의 길게 누름 기준(초)을 확인한다.", "grep -n SEEN /etc/rc.button/reset"],
          ["기준보다 2초 길게 누르고 뗀다.", "(버튼 조작)"],
          ["콘솔에서 초기화와 재부팅을 본다.", "(관찰)"],
          ["부팅 후 설정이 초기값인지 본다.", "uci get system.@system[0].hostname; ls /overlay/upper/etc 2>/dev/null | head"]],
  screen: `FACTORY RESET
...
procd: - shutdown -
reboot: Restarting system
...(부팅 후)
OpenWrt`,
  metric: ["초기화 수행 여부", "초기화 후 부팅 시간"],
  pass: ["재부팅 뒤 설정이 초기값(호스트 이름 OpenWrt, 기본 LAN 192.168.1.1)이다.", "초기화 후 정상 부팅해 콘솔 로그인이 된다."],
  restore: ["PC 에서 백업 파일 복사: scp -O backup-YYYYMMDD.tar.gz root@192.168.1.1:/tmp/", "sysupgrade -r /tmp/backup-YYYYMMDD.tar.gz; reboot", "복구 후 hostname, 네트워크 설정 확인"] },
]},
// ───────────────────────── 8
{ cat: 8, name: "ubus 인터페이스 (system 객체)", intro: "procd 가 ubus 에 등록한 system 객체의 메서드 응답과, ubusd 가 죽었을 때의 재연결을 확인한다. 근거: system.c, ubus.c 해설.",
items: [
{ id: "8-1", t: "procd 객체 등록 확인", cls: "일반", setup: "B",
  purpose: "procd 가 등록하는 객체(system, service, container, hotplug.*)가 ubus 에 있는지 확인한다.",
  basis: "procd_전체구조개요 5.3절, ubus.c해설(ubus_init_*)",
  pre: ["SSH 접속"],
  steps: [["객체 목록을 본다.", "ubus list | grep -E '^(system|service|container|hotplug\\.)'"],
          ["system 메서드를 본다.", "ubus -v list system"]],
  screen: `container
hotplug.block
hotplug.iface
...
service
system
'system' @5e6f7a8b
	"board":{}
	"info":{}
	"reboot":{}
	"watchdog":{"frequency":"Integer","timeout":"Integer","magicclose":"Boolean","stop":"Boolean"}
	"signal":{"pid":"Integer","signum":"Integer"}
	"validate_firmware_image":{"path":"String"}
	"sysupgrade":{"path":"String","force":"Boolean","backup":"String","prefix":"String","command":"String","options":"Table"}`,
  metric: ["등록 객체 수", "system 메서드 수"],
  pass: ["system, service, container 와 hotplug.* 가 1개 이상 있다.", "system 메서드 7개(board, info, reboot, watchdog, signal, validate_firmware_image, sysupgrade)가 있다."] },
{ id: "8-2", t: "system board 응답", cls: "일반", setup: "B",
  purpose: "board 응답의 각 필드가 원천 파일 값과 같은지 확인한다.",
  basis: "system.c해설(system_board: model, board_name 은 /tmp/sysinfo 우선, release 는 /etc/openwrt_release)",
  pre: ["SSH 접속"],
  steps: [["board 를 호출한다.", "ubus call system board"],
          ["원천 값과 대조한다.", "cat /tmp/sysinfo/model /tmp/sysinfo/board_name; uname -r; cat /proc/sys/kernel/hostname; grep -E 'DISTRIB_(RELEASE|REVISION|TARGET)' /etc/openwrt_release"]],
  screen: `{
	"kernel": "6.6.93",
	"hostname": "OpenWrt",
	"system": "ARMv8 Processor rev 4",
	"model": "Bananapi BPI-R4 Pro 4E",
	"board_name": "bananapi,bpi-r4-pro-4e",
	"rootfs_type": "squashfs",
	"release": { "distribution": "OpenWrt", "version": "24.10.0", "revision": "r28427-...", "target": "mediatek/filogic", ... }
}`,
  metric: ["필드별 일치 여부(kernel, hostname, model, board_name, release)"],
  pass: ["kernel=uname -r, hostname, model, board_name, release 값이 원천 파일과 모두 같다.", "system 이 ARMv8 Processor 로 시작한다.", "값은 예시이며 실제 값을 결과란에 기록한다."] },
{ id: "8-3", t: "system info 응답", cls: "일반", setup: "B",
  purpose: "info 응답의 uptime, memory 값이 커널 값과 맞는지 확인한다.",
  basis: "system.c해설(system_info: sysinfo(), /proc/meminfo)",
  pre: ["SSH 접속"],
  steps: [["info 와 커널 값을 이어서 출력한다.", "ubus call system info; cat /proc/uptime; grep -E 'MemTotal|MemAvailable' /proc/meminfo"]],
  screen: `{ "localtime": 1795700000, "uptime": 1234, "load": [ 2048, 1024, 512 ],
  "memory": { "total": 8305000448, "free": ..., "available": ..., "cached": ... },
  "root": { "total": ..., "free": ... }, "tmp": { ... }, "swap": { "total": 0, "free": 0 } }
1234.56 ...
MemTotal:        8110352 kB
MemAvailable:    ...`,
  metric: ["uptime 차", "memory.total 과 MemTotal × 1024 의 차"],
  pass: ["uptime 이 /proc/uptime 정수부와 1초 이내로 같다.", "memory.total 이 MemTotal × 1024 와 1% 이내로 같다.", "root, tmp 항목이 있다."] },
{ id: "8-4", t: "system signal", cls: "일반", setup: "B",
  purpose: "system signal 메서드가 지정한 pid 에 시그널을 보내는지 확인한다.",
  basis: "system.c해설(proc_signal: kill(pid, signum))",
  pre: ["SSH 접속"],
  steps: [["대상 프로세스를 만든다.", "sleep 1000 & P=$!; echo $P"],
          ["SIGTERM(15)을 보낸다.", "ubus call system signal \"{\\\"pid\\\":$P,\\\"signum\\\":15}\"; sleep 1; ls -d /proc/$P 2>/dev/null || echo terminated"]],
  screen: `4321
terminated`,
  metric: ["대상 프로세스 종료 여부"],
  pass: ["1초 안에 terminated 가 나온다."] },
{ id: "8-5", t: "ubusd 재시작 후 procd 재연결", cls: "일반", setup: "A",
  purpose: "ubusd 를 강제로 죽였을 때 procd 가 ubusd 를 다시 띄우고(respawn) 재연결해 객체를 다시 제공하는지 확인한다.",
  basis: "ubus.c해설(재시도 50ms → 1000ms), service/instance.c해설(ubusd 는 respawn 3600 1 0 으로 계속 재시작)",
  pre: ["시리얼 콘솔에서 수행(SSH 는 영향받을 수 있음)"],
  steps: [["ubusd PID 를 기록하고 죽인다.", "P1=$(pidof ubusd); echo $P1; kill -9 $P1; date +%T"],
          ["1초마다 새 PID 와 응답을 본다.", "for i in $(seq 1 10); do sleep 1; echo \"$(date +%T) $(pidof ubusd)\"; ubus call system board >/dev/null 2>&1 && echo OK && break; done"],
          ["procd 객체가 다시 있는지 본다.", "ubus list | grep -cE '^(system|service)$'"]],
  screen: `1002
15:30:00
15:30:01 1450
15:30:02 1450
OK
2`,
  metric: ["kill ~ ubus call 성공 시간(초)"],
  pass: ["ubusd 가 새 PID 로 다시 뜬다.", "5초 안에 ubus call system board 가 성공한다.", "system, service 객체 2개가 다시 보인다."],
  note: "netifd, rpcd 등 다른 데몬도 재연결한다. 시험 뒤 LAN 접속(웹, SSH)이 되는지 함께 확인하고, 안 되면 재부팅 후 비고에 적는다." },
]},
// ───────────────────────── 9
{ cat: 9, name: "워치독", intro: "procd 가 /dev/watchdog 을 열어 5초마다 핑하고(타임아웃 30초), ubus 로 설정을 바꾸며, 핑이 멈추면 하드웨어가 보드를 리셋하는지 확인한다. 근거: watchdog.c, system.c, init.c 해설.",
items: [
{ id: "9-1", t: "워치독 동작 상태", cls: "일반", setup: "B",
  purpose: "procd 가 워치독을 열고 기본값(timeout 30, frequency 5)으로 핑 중인지 확인한다.",
  basis: "watchdog.c해설(wdt_drv_timeout=30, wdt_frequency=5), system.c해설(watchdog 메서드)",
  pre: ["SSH 접속"],
  steps: [["상태를 조회한다.", "ubus call system watchdog"],
          ["PID 1 이 워치독 장치를 열고 있는지 본다.", "ls -l /proc/1/fd | grep watchdog"],
          ["드라이버 메시지를 본다.", "dmesg | grep -iE 'watchdog|wdt'"]],
  screen: `{ "status": "running", "timeout": 30, "frequency": 5, "magicclose": false }
lr-x------ 1 root root 64 ... 3 -> /dev/watchdog
mtk-wdt 1001c000.watchdog: Watchdog enabled (timeout=31 sec, nowayout=0)`,
  metric: ["status, timeout, frequency 값"],
  pass: ["status 가 running, timeout 30, frequency 5 다.", "PID 1 의 fd 에 /dev/watchdog 이 있다."] },
{ id: "9-2", t: "워치독 설정 변경 규칙", cls: "설정 변경", setup: "B",
  purpose: "timeout, frequency 변경 시 procd 의 보정 규칙(frequency 는 timeout/2 이하, timeout 은 frequency 초과)이 적용되는지 확인한다.",
  basis: "watchdog.c해설 6장(frequency > timeout/2 면 timeout/2, timeout <= frequency 면 frequency×2)",
  pre: ["9-1 합격"],
  steps: [["timeout 만 60 으로 바꾼다.", "ubus call system watchdog '{\"timeout\":60}'"],
          ["frequency 를 40 으로 요청한다(60/2=30 으로 보정 예상).", "ubus call system watchdog '{\"frequency\":40}'"],
          ["timeout 을 frequency 이하로 요청한다.", "ubus call system watchdog '{\"frequency\":5,\"timeout\":3}'"],
          ["기본값으로 되돌린다.", "ubus call system watchdog '{\"frequency\":5,\"timeout\":30}'"]],
  screen: `{ "status": "running", "timeout": 60, "frequency": 5, ... }
{ "status": "running", "timeout": 60, "frequency": 30, ... }
{ "status": "running", "timeout": 3, "frequency": 1, ... }     <- frequency 가 timeout/2 로 먼저 줄어든다
{ "status": "running", "timeout": 30, "frequency": 5, ... }`,
  metric: ["단계별 응답의 timeout, frequency"],
  pass: ["각 단계 응답이 예상 값(60/5, 60/30, 3/1, 30/5)과 같다.", "시험 중 보드가 리셋되지 않는다."],
  note: "frequency 를 timeout/2 이하로 줄이는 규칙이 먼저 적용되어, timeout 3 요청은 3/1 이 된다(261127 실측, 해설의 10/5 기대값을 수정). 다른 값이 나오면 그대로 기록한다.",
  restore: ["ubus call system watchdog '{\"frequency\":5,\"timeout\":30}'"] },
{ id: "9-3", t: "magicclose 정지 → 리셋 없음", cls: "재부팅 수반", setup: "A",
  purpose: "magicclose 를 켜고 워치독을 멈추면 드라이버가 정상 해제되어 보드가 리셋되지 않는지 확인한다. 실패하면 30초 뒤 리셋된다.",
  basis: "watchdog.c해설(watchdog_set_stopped: watchdog_close(wdt_magicclose))",
  pre: ["콘솔 로그 기록", "드라이버 nowayout=0 확인(9-1 dmesg)"],
  steps: [["magicclose 를 켜고 정지한다.", "ubus call system watchdog '{\"magicclose\":true}'; ubus call system watchdog '{\"stop\":true}'; date +%T"],
          ["60초 동안 리셋이 없는지 본다.", "sleep 60; date +%T; ubus call system watchdog"],
          ["다시 시작한다.", "ubus call system watchdog '{\"stop\":false}'; ubus call system watchdog '{\"magicclose\":false}'"]],
  screen: `15:40:00
15:41:00
{ "status": "stopped", "timeout": 30, "frequency": 5, "magicclose": true }
{ "status": "running", ... }`,
  metric: ["정지 후 60초 동안 리셋 여부"],
  pass: ["60초 동안 리셋이 없고 status 가 stopped 다.", "stop:false 후 running 으로 돌아온다."],
  restore: ["리셋되었다면 정상 부팅 확인 후 결과에 '리셋됨'을 적고 9-4 를 생략한다."] },
{ id: "9-4", t: "핑 정지 → 하드웨어 리셋", cls: "파괴적", setup: "A",
  purpose: "magicclose 없이 워치독을 멈추면 핑이 끊겨 타임아웃(30초) 뒤 하드웨어 리셋이 일어나는지 확인한다. 실행 중 리셋은 파일시스템 쓰기 도중 전원이 끊긴 것과 같다.",
  basis: "watchdog.c해설(watchdog_set_stopped, WDIOF_CARDRESET → 'Watchdog has previously reset the system')",
  pre: ["4장 공통 백업 B-1 완료", "진행 중인 쓰기 작업 없음, sync 실행"],
  backup: ["sync; sysupgrade -b /tmp/backup-wdt.tar.gz 후 PC 로 복사"],
  steps: [["magicclose 가 false 인지 확인하고 정지한다.", "sync; ubus call system watchdog '{\"magicclose\":false}'; ubus call system watchdog '{\"stop\":true}'; date +%T"],
          ["리셋될 때까지 콘솔을 관찰하고 시각을 기록한다.", "(관찰: U-Boot/BL2 배너 시각)"],
          ["부팅 후 리셋 원인 로그를 찾는다.", "dmesg | grep -i 'previously reset' ; logread | grep -i 'previously reset'"]],
  screen: `15:50:00                 <- stop
...
(약 30초 뒤)
NOTICE:  BL2: v2.10.0 ...   <- 보드 리셋, 부트로더 시작
...
procd: Watchdog has previously reset the system   (드라이버가 bootstatus 를 지원할 때)`,
  metric: ["stop ~ 리셋 시간(초)"],
  pass: ["25~35초 안에 보드가 리셋된다.", "리셋 후 정상 부팅한다.", "'previously reset' 로그 유무를 기록한다(드라이버 지원 여부에 따라 없을 수 있음, 판정에는 쓰지 않음)."],
  restore: ["리셋 후 부팅되지 않으면 1-4 failsafe 진입 → mount_root → 로그 확인", "설정 손상 시 sysupgrade -r <백업> 으로 복구"] },
]},
// ───────────────────────── 10
{ cat: 10, name: "시그널·종료", intro: "PID 1 procd 의 시그널 처리(SIGTERM/SIGINT 재부팅, SIGUSR1/SIGUSR2/SIGPWR 전원 끄기, SIGHUP 무시)와 종료 절차(SHUTDOWN → HALT: rcS K, SIGTERM, SIGKILL, sync, reboot)를 확인한다. 근거: signal.c, state.c 해설.",
items: [
{ id: "10-1", t: "reboot 명령 정상 종료 절차", cls: "재부팅 수반", setup: "A",
  purpose: "reboot 명령(PID 1 에 SIGTERM)이 shutdown 상태를 거쳐 K 스크립트, 프로세스 정리, 재부팅으로 이어지는지 확인한다.",
  basis: "signal.c해설(SIGTERM → procd_shutdown(RB_AUTOBOOT)), state.c해설(SHUTDOWN, HALT)",
  pre: ["콘솔 로그 타임스탬프 켜기"],
  steps: [["재부팅한다.", "reboot"],
          ["콘솔 메시지 순서와 reboot 입력 ~ 부트로더 배너 시간을 기록한다.", "(관찰)"]],
  screen: `root@OpenWrt:~# reboot
procd: - shutdown -
... (K 스크립트 출력)
[ 1234.5] reboot: Restarting system
NOTICE:  BL2: ...`,
  metric: ["reboot ~ 'Restarting system' 시간(초)"],
  pass: ["- shutdown - 이 나온다.", "Restarting system 후 정상 부팅한다.", "reboot ~ Restarting system 이 30초 이내다(4-6 의 시험 스크립트가 없을 때)."] },
{ id: "10-2", t: "ubus system reboot", cls: "재부팅 수반", setup: "B",
  purpose: "ubus 의 reboot 메서드가 같은 종료 절차를 타는지 확인한다.",
  basis: "system.c해설(reboot), signal.c해설(종료 경로 합류)",
  pre: ["콘솔 로그 기록"],
  steps: [["ubus 로 재부팅한다.", "ubus call system reboot"],
          ["콘솔 메시지를 본다.", "(관찰)"]],
  screen: `procd: - shutdown -
reboot: Restarting system`,
  metric: ["종료 절차 메시지"],
  pass: ["10-1 과 같은 순서로 종료되고 정상 부팅한다."] },
{ id: "10-3", t: "전원 끄기 (poweroff, SIGUSR2/SIGUSR1/SIGPWR)", cls: "재부팅 수반", setup: "A",
  purpose: "poweroff 가 RB_POWER_OFF 경로를 타는지 확인한다. 보드가 전원 차단을 지원하지 않으면 멈춘 상태로 남을 수 있다.",
  basis: "signal.c해설(SIGUSR1, SIGUSR2, SIGPWR → procd_shutdown(RB_POWER_OFF)), state.c해설('- power down -')",
  pre: ["보드 전원을 직접 껐다 켤 수 있을 것"],
  steps: [["poweroff 를 실행한다.", "poweroff"],
          ["콘솔 메시지와 보드 상태(LED, 전원)를 본다.", "(관찰)"],
          ["전원을 다시 넣어 부팅한다.", "(전원 재인가)"],
          ["(선택) kill -USR1 1 로 같은 동작을 확인한다.", "kill -USR1 1"]],
  screen: `procd: - shutdown -
procd: - power down -
reboot: Power down`,
  metric: ["power down 메시지", "보드 전원 상태"],
  pass: ["- power down - 과 Power down 메시지가 나온다.", "재부팅되지 않고 멈춘다(보드가 전원 차단을 지원하면 꺼짐).", "전원 재인가 후 정상 부팅한다."] },
{ id: "10-4", t: "SIGHUP 무시", cls: "일반", setup: "A",
  purpose: "PID 1 에 SIGHUP 을 보내도 재부팅하지 않고 로그만 남기는지 확인한다.",
  basis: "signal.c해설(SIGHUP → sa_dummy, 'unexpected signal' 로그)",
  pre: ["콘솔 접속"],
  steps: [["SIGHUP 을 보낸다.", "kill -HUP 1; sleep 3; cat /proc/uptime"],
          ["로그를 본다.", "logread | tail -3; dmesg | tail -3"]],
  screen: `1500.12 ...       <- uptime 이 계속 증가(재부팅 없음)
... procd: Got unexpected signal 1`,
  metric: ["재부팅 여부"],
  pass: ["재부팅되지 않는다.", "unexpected signal 로그 유무를 기록한다."] },
{ id: "10-5", t: "SIGTERM 무시 프로세스가 있을 때 HALT", cls: "재부팅 수반", setup: "A",
  purpose: "SIGTERM 을 무시하는 프로세스가 있어도 HALT 단계의 SIGKILL 로 정리되고 재부팅이 진행되는지 확인한다.",
  basis: "state.c해설(HALT: kill(-1, SIGTERM) → sleep 1 → kill(-1, SIGKILL) → reboot)",
  pre: ["콘솔 접속"],
  steps: [["SIGTERM 을 무시하는 프로세스를 띄운다(procd 관리 밖).", "sh -c 'trap \"\" TERM; while true; do sleep 1; done' & echo $!"],
          ["재부팅하고 시간을 잰다.", "reboot"]],
  screen: `procd: - shutdown -
...
reboot: Restarting system`,
  metric: ["reboot ~ Restarting system 시간"],
  pass: ["10-1 측정값 + 3초 이내에 재부팅된다."] },
]},
// ───────────────────────── 11
{ cat: 11, name: "펌웨어 업그레이드", intro: "procd 의 system validate_firmware_image, sysupgrade 메서드와 upgraded 단계(PID 1 인계, 워치독 유지)를 확인한다. 11-3 은 eMMC 의 OpenWrt 영역에 쓰는 파괴적 시험이다. 근거: sysupgrade.c, upgraded.c, system.c 해설, SDK사용법 문서(이미지 종류).",
items: [
{ id: "11-1", t: "정상 이미지 검증", cls: "일반", setup: "B",
  purpose: "빌드한 sysupgrade 이미지를 validate_firmware_image 로 검증하면 valid 가 참인지 확인한다.",
  basis: "system.c해설(validate_firmware_image), sysupgrade.c해설(validate_firmware_image_call)",
  pre: ["PC 에 *-squashfs-sysupgrade.itb 준비(bin/targets/mediatek/filogic/)", "메모리에 여유가 있을 것(/tmp 사용)"],
  steps: [["PC 에서 보드로 복사한다.", "PC: scp -O openwrt-mediatek-filogic-bananapi_bpi-r4-pro-4e-squashfs-sysupgrade.itb root@192.168.1.1:/tmp/fw.itb"],
          ["검증한다.", "ubus call system validate_firmware_image '{\"path\":\"/tmp/fw.itb\"}'"],
          ["sysupgrade 테스트 모드로도 확인한다.", "sysupgrade -T /tmp/fw.itb; echo rc=$?"]],
  screen: `{
	"tests": { "fwtool_signature": true, "fwtool_device_match": true },
	"valid": true,
	"forceable": true,
	"allow_backup": true
}
rc=0`,
  metric: ["valid, forceable, allow_backup 값", "sysupgrade -T 종료 코드"],
  pass: ["valid 가 true 다.", "sysupgrade -T 가 0 으로 끝난다."] },
{ id: "11-2", t: "손상 이미지 거부", cls: "일반", setup: "B",
  purpose: "임의 데이터 파일을 검증하면 valid 가 거짓이고 sysupgrade 가 거부하는지 확인한다.",
  basis: "sysupgrade.c해설('Firmware image is broken and cannot be installed', 'Firmware image is invalid')",
  pre: ["11-1 합격"],
  steps: [["손상 파일을 만든다.", "dd if=/dev/urandom of=/tmp/bad.itb bs=1k count=2048"],
          ["검증한다.", "ubus call system validate_firmware_image '{\"path\":\"/tmp/bad.itb\"}'"],
          ["테스트 모드로 확인한다(실제 쓰기 없음).", "sysupgrade -T /tmp/bad.itb; echo rc=$?"],
          ["지운다.", "rm /tmp/bad.itb"]],
  screen: `{ "tests": { ... false ... }, "valid": false, "forceable": true, "allow_backup": false }
Image check failed.
rc=1`,
  metric: ["valid 값", "sysupgrade -T 종료 코드"],
  pass: ["valid 가 false 다.", "sysupgrade -T 가 0 이 아닌 값으로 끝난다."],
  note: "-F(force) 를 붙인 실제 sysupgrade 는 하지 않는다." },
{ id: "11-3", t: "sysupgrade 수행 (upgraded 인계, 설정 유지)", cls: "파괴적", setup: "A",
  purpose: "정상 이미지로 sysupgrade 를 하면 procd 가 서비스를 멈추고 upgraded 로 PID 1 을 넘기며, 쓰기 중 워치독 리셋 없이 끝나고 설정이 유지되는지 확인한다.",
  basis: "sysupgrade.c해설(sysupgrade_exec_upgraded), upgraded.c해설(워치독 이어받기, stage2 실행 후 reboot), watchdog.c해설(WDTFD)",
  pre: ["11-1 합격 이미지", "4장 공통 백업 B-1, B-2 완료", "현재 버전 기록: ubus call system board | grep -A6 release", "복구용 microSD(sdcard.img) 준비"],
  backup: ["설정 백업: sysupgrade -b /tmp/backup-pre-upg.tar.gz → PC 로 복사", "현재 펌웨어 보관: PC 에 현재 설치된 sysupgrade.itb(또는 eMMC 이미지 백업 폴더 20261126-608MiB이미지-최초프로젝트백업) 보관", "유지 확인용 표식: echo upg-mark > /etc/upg-mark; echo /etc/upg-mark >> /etc/sysupgrade.conf"],
  steps: [["유지 확인용 표식을 만든다.", "echo upg-mark-$(date +%s) > /etc/upg-mark; echo /etc/upg-mark >> /etc/sysupgrade.conf; cat /etc/upg-mark"],
          ["시리얼 콘솔에서 업그레이드를 실행한다.", "sysupgrade -v /tmp/fw.itb"],
          ["콘솔 메시지를 끝까지 기록한다(워치독 인계, stage2, 재부팅).", "(관찰)"],
          ["부팅 후 버전과 표식을 본다.", "ubus call system board | grep -A6 release; cat /etc/upg-mark"]],
  screen: `Commencing upgrade. Closing all shell sessions.
Watchdog handover: fd=3
- watchdog -
upgraded: Sending TERM to remaining processes ...
upgraded: Performing system upgrade...
...
Upgrade completed
Rebooting system...
reboot: Restarting system
...(부팅 후)
upg-mark-1795700000`,
  metric: ["업그레이드 소요 시간(명령 ~ 재부팅)", "중간 워치독 리셋 여부", "설정 유지 여부"],
  pass: ["중간에 리셋 없이 Upgrade completed 와 재부팅까지 진행된다.", "부팅 후 release.revision(또는 빌드 날짜)이 새 이미지 값이다.", "/etc/upg-mark 와 네트워크 설정이 유지된다."],
  restore: ["부팅되면: sysupgrade -v <이전 itb> 로 되돌리기", "부팅되지 않으면: 1-4 failsafe 로 들어가 sysupgrade -n <이전 itb>", "failsafe 도 안 되면: microSD(sdcard.img) 로 부팅해 eMMC 복구(SDK사용법 문서 절차)", "시험 후 /etc/sysupgrade.conf 에 추가한 줄과 /etc/upg-mark 삭제"] },
]},
// ───────────────────────── 12
{ cat: 12, name: "디버그·로그", intro: "procd 와 init 의 로그 채널(부팅 초기 커널 로그, INIT 이후 syslog)과 디버그 수준 설정을 확인한다. 근거: procd.c, preinit.c, init.c, state.c 해설.",
items: [
{ id: "12-1", t: "로그 채널 전환", cls: "일반", setup: "A",
  purpose: "INIT 전까지의 procd 메시지는 커널 로그(dmesg)에, init complete 등 이후 메시지는 syslog(logread)에 있는지 확인한다.",
  basis: "procd.c해설(ulog_open ULOG_KMSG), state.c해설(INIT 끝에서 ULOG_SYSLOG 로 전환)",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "정상 부팅 완료"],
  steps: [["dmesg 에서 procd 메시지를 본다.", "dmesg | grep 'procd:'"],
          ["logread 에서 procd 메시지를 본다.", "logread | grep 'procd:' | head"]],
  screen: `[    9.80] procd: - early -
[   10.60] procd: - ubus -
[   10.70] procd: - init -
...
... user.notice procd: - init complete -`,
  metric: ["채널별 메시지 위치"],
  pass: ["early, ubus, init 은 dmesg 에 있다.", "init complete 는 logread 에 있다."] },
{ id: "12-2", t: "디버그 수준 선택 (preinit 키 입력)", cls: "재부팅 수반", setup: "A",
  purpose: "preinit 에서 디버그 수준을 고르면 /tmp/debug_level → DBGLVL 로 procd 에 전달되어 상세 로그가 나오는지 확인한다.",
  basis: "initd/preinit.c해설(check_dbglvl: /tmp/debug_level 읽고 삭제, DBGLVL 전달), procd.c해설(DEBUG(level))",
  pre: ["콘솔 로그 기록"],
  steps: [["재부팅하고 안내가 나오면 3 을 누르고 Enter.", "reboot\n3 [Enter]"],
          ["procd 환경과 상세 로그를 본다.", "tr '\\0' '\\n' < /proc/1/environ | grep DBGLVL; logread | grep -cE 'procd: (start|stop) /etc/rc.d'"],
          ["/tmp/debug_level 이 지워졌는지 본다.", "ls /tmp/debug_level 2>&1"],
          ["다시 재부팅해(키 입력 없이) 상세 로그가 없는지 본다.", "reboot\n(부팅 후) logread | grep -cE 'procd: (start|stop) /etc/rc.d'"]],
  screen: `DBGLVL=3
42
ls: /tmp/debug_level: No such file or directory
(다음 부팅)
0`,
  metric: ["디버그 부팅 때 start/stop 로그 수", "일반 부팅 때 수"],
  pass: ["디버그 부팅에서 start/stop 로그가 S 링크 수 × 2 와 같다.", "/tmp/debug_level 이 없다(읽은 뒤 삭제).", "일반 부팅에서는 0 이다."],
  note: "안내 문구가 없으면 '해당 없음' 으로 하고 비고에 적는다. DBGLVL 이 환경에 남지 않을 수도 있으므로 판정은 로그 수로 한다." },
]},
// ───────────────────────── 13
{ cat: 13, name: "격리 기능 ujail/seccomp/uxc (선택)", intro: "procd-ujail, procd-seccomp, uxc 패키지가 이미지에 있을 때만 수행한다. 13-1 에서 없음으로 나오면 13-2 이후는 모두 '해당 없음' 으로 판정한다. 근거: jail/*.c, trace/*.c, uxc.c 해설.",
items: [
{ id: "13-1", t: "격리 패키지 설치 확인", cls: "일반", setup: "B",
  purpose: "선택 패키지와 커널 네임스페이스 지원 여부를 확인한다.",
  basis: "procd_패키지Makefile해설, procd_전체구조개요 2장",
  pre: ["SSH 접속"],
  steps: [["패키지와 실행 파일을 본다.", "opkg list-installed 2>/dev/null | grep -E '^(procd-ujail|procd-seccomp|uxc) ' ; ls -l /sbin/ujail /sbin/utrace /sbin/uxc 2>&1"],
          ["네임스페이스 지원을 본다.", "ls /proc/self/ns/"]],
  screen: `procd-ujail - 2024.12.22~42d39376-r1
/sbin/ujail
cgroup  ipc  mnt  net  pid  time  user  uts`,
  metric: ["설치된 패키지 목록"],
  pass: ["결과를 기록한다. procd-ujail 이 없으면 13-2, 13-3 은 해당 없음, procd-seccomp 가 없으면 13-4 해당 없음, uxc 가 없으면 13-5 해당 없음."] },
{ id: "13-2", t: "ujail 단독 실행", cls: "일반", setup: "B",
  purpose: "ujail 로 실행한 명령이 새 마운트 네임스페이스에서 최소 파일시스템만 보는지 확인한다.",
  basis: "jail/jail.c해설(clone, pivot_root), jail/fs.c해설(의존 파일 자동 등록), jail/elf.c해설",
  pre: ["13-1 에서 ujail 있음"],
  steps: [["ujail 로 ls / 를 실행한다.", "ujail -n jtest -p -- /bin/ls /"],
          ["비교로 그냥 실행한다.", "ls /"]],
  screen: `bin  dev  lib  proc  ...        <- 필요한 것만 있음 (jail 안)
bin  dev  etc  lib  mnt  overlay  proc  rom  root  sbin  sys  tmp  usr  var  www`,
  metric: ["jail 안 / 항목 수"],
  pass: ["jail 안 목록이 일반 목록보다 적고 /etc, /overlay, /root 가 없다.", "오류 없이 끝난다."],
  note: "-p(procfs 마운트, 마운트 네임스페이스) 같은 격리 옵션이 없으면 ujail 은 'Not using namespaces, capabilities or seccomp !!!' 와 사용법만 출력하고 실행하지 않는다(261127 실측). 결과가 같으면 ujail -h 로 이 빌드의 옵션을 확인해 기록한다." },
{ id: "13-3", t: "서비스 jail 적용", cls: "설정 변경", setup: "B",
  purpose: "procd 서비스에 jail 을 설정하면 인스턴스가 다른 마운트 네임스페이스에서 실행되는지 확인한다.",
  basis: "service/instance.c해설(jail 설정 시 ujail <옵션> -- 를 앞에 붙임)",
  pre: ["13-1 에서 ujail 있음", "부록 A 의 procdtest 에 jail 줄 추가(부록 A 참고)"],
  steps: [["jail 모드로 시작한다.", "echo jail > /tmp/procdtest.mode; /etc/init.d/procdtest restart; sleep 2"],
          ["네임스페이스를 비교한다.", "P=$(pgrep -f hello-procd | tail -1); ls -l /proc/1/ns/mnt /proc/$P/ns/mnt; ps w | grep [u]jail"],
          ["되돌린다.", "rm /tmp/procdtest.mode; /etc/init.d/procdtest restart"]],
  screen: `lrwxrwxrwx ... /proc/1/ns/mnt -> mnt:[4026531840]
lrwxrwxrwx ... /proc/3500/ns/mnt -> mnt:[4026532201]
 3499 root ... /sbin/ujail -t 5 -n procdtest -l -- /bin/sh -c while true; ...`,
  metric: ["mnt 네임스페이스 번호 차이"],
  pass: ["인스턴스의 mnt 번호가 PID 1 과 다르다.", "ujail 이 인스턴스 앞에 붙어 실행된다.", "hello-procd 로그가 계속 기록된다(log 옵션)."] },
{ id: "13-4", t: "seccomp 적용 상태", cls: "설정 변경", setup: "B",
  purpose: "seccomp 프로필을 지정한 인스턴스에 필터가 걸리는지 확인한다.",
  basis: "jail/seccomp.c, jail/preload.c, trace/trace.c 해설(seccomp 을 거는 세 가지 경로)",
  pre: ["13-1 에서 procd-seccomp 있음", "/etc/seccomp/ 의 기존 프로필 확인(ls /etc/seccomp/)"],
  steps: [["seccomp 프로필이 있는 서비스의 PID 를 찾는다(예: 프로필 이름과 같은 서비스).", "ls /etc/seccomp/; P=$(pidof <서비스>)"],
          ["필터 상태를 본다.", "grep Seccomp /proc/$P/status"]],
  screen: `Seccomp:	2
Seccomp_filters:	1`,
  metric: ["Seccomp 값"],
  pass: ["Seccomp 가 2(필터 모드)다.", "서비스가 정상 동작한다."] },
{ id: "13-5", t: "uxc 컨테이너 목록", cls: "일반", setup: "B",
  purpose: "uxc 가 procd 의 container 객체와 통신하는지 확인한다.",
  basis: "uxc.c해설, service/service.c해설(container 객체)",
  pre: ["13-1 에서 uxc 있음"],
  steps: [["목록을 본다.", "uxc list; ubus call container list"]],
  screen: `(등록된 컨테이너가 없으면 빈 목록)
{ }`,
  metric: ["명령 성공 여부"],
  pass: ["uxc list 와 ubus call container list 가 오류 없이 끝난다."] },
]},
// ───────────────────────── 14
{ cat: 14, name: "결함 확인 시험", intro: "해설 문서의 '코드를 읽으며 본 점' 중 보드에서 안전하게 재현해 볼 수 있는 것을 골랐다. 이 장의 '기대 동작' 은 올바른 동작이고, 해설이 지적한 결함이 실제로 있으면 불합격(결함 확인)으로 판정한다. 재현이 위험하거나 불가능한 항목은 7장 표에 미시험 사유와 함께 적었다.",
items: [
{ id: "14-1", t: "설정 끝부분만 바뀐 경우의 변경 감지", cls: "설정 변경", setup: "B",
  purpose: "환경변수 값의 마지막 글자만 바꾸고 reload 했을 때 procd 가 변경을 감지해 인스턴스를 다시 시작하는지 확인한다.",
  basis: "utils/utils.c해설 7장(blobmsg_list_equal 의 memcmp 가 속성 마지막 4바이트를 비교하지 않는 것으로 읽힘)",
  pre: ["procdtest 기본 모드 실행 중(FOO=abcd)"],
  steps: [["같은 길이로 마지막 글자만 바꾼다.", "P1=$(pgrep -f hello-procd); echo abce > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P2=$(pgrep -f hello-procd); echo $P1 $P2; tr '\\0' '\\n' < /proc/$P2/environ | grep FOO"],
          ["마지막 2~3글자만 바꿔 반복한다.", "echo abxy > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; pgrep -f hello-procd; tr '\\0' '\\n' < /proc/$(pgrep -f hello-procd)/environ | grep FOO"],
          ["비교로 앞 글자를 바꾼다.", "echo zbxy > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; tr '\\0' '\\n' < /proc/$(pgrep -f hello-procd)/environ | grep FOO"],
          ["정리한다.", "rm /tmp/procdtest.foo; /etc/init.d/procdtest restart"]],
  screen: `(올바른 동작) 3240 3301 / FOO=abce   <- PID 바뀜
(결함 시)     3240 3240 / FOO=abcd   <- 변경 무시`,
  metric: ["각 변경 후 PID 변화와 FOO 값"],
  pass: ["모든 변경에서 PID 가 바뀌고 FOO 가 새 값이다 → 합격(결함 재현 안 됨).", "끝부분 변경만 무시되면 불합격(결함 확인). 결함 기록표에 적는다."] },
{ id: "14-2", t: "hotplug.d 스크립트 이름에 공백", cls: "설정 변경", setup: "B",
  purpose: "/etc/hotplug.d 의 스크립트 이름에 공백이 있을 때도 실행되는지 확인한다.",
  basis: "hotplug-dispatch.c해설(스크립트 경로를 따옴표 없이 '. %s' 로 쉘에 넘김)",
  pre: ["6-4 합격"],
  steps: [["공백이 있는 이름의 스크립트를 만든다.", "printf 'logger -t hpsp-test run\\n' > '/etc/hotplug.d/iface/99-hp space'"],
          ["ubus 로 호출한다.", "ubus call hotplug.iface call '{\"env\":[\"ACTION=ifup\",\"INTERFACE=testif\"]}'; sleep 1; logread | grep -E 'hpsp-test|99-hp' | tail -3"],
          ["지운다.", "rm '/etc/hotplug.d/iface/99-hp space'"]],
  screen: `(올바른 동작) ... hpsp-test: run
(결함 시)     ... sh: /etc/hotplug.d/iface/99-hp: not found`,
  metric: ["실행 여부"],
  pass: ["hpsp-test: run 이 기록되면 합격.", "not found 등으로 실행되지 않으면 불합격(결함 확인). 실사용 영향은 이름에 공백을 쓰지 않으면 없으므로 영향도 '낮음' 으로 적는다."],
  restore: ["rm '/etc/hotplug.d/iface/99-hp space'"] },
{ id: "14-3", t: "system signal 의 pid 범위 검사", cls: "일반", setup: "B",
  purpose: "pid 에 4294967295 를 넣으면 -1(모든 프로세스)로 바뀌는지 확인한다. 시그널 번호 0(실제로 아무 것도 보내지 않는 존재 확인용)으로 시험하므로 안전하다.",
  basis: "system.c해설 6장(pid 를 u32 로 받아 kill 에 넘김, 오류 무시)",
  pre: ["SSH 접속. 반드시 signum 0 으로만 수행한다"],
  steps: [["범위를 벗어난 pid 로 호출한다.", "ubus call system signal '{\"pid\":4294967295,\"signum\":0}'; echo rc=$?"],
          ["없는 pid 로 호출한다.", "ubus call system signal '{\"pid\":99999,\"signum\":0}'; echo rc=$?"]],
  screen: `(결함 시) rc=0     <- 둘 다 오류 없이 성공
(올바른 동작) Command failed: Invalid argument / Not found`,
  metric: ["두 호출의 반환 코드"],
  pass: ["범위 밖 pid 와 없는 pid 가 오류로 거부되면 합격.", "둘 다 rc=0 이면 불합격(결함 확인: 입력 검사 없음, kill 오류 무시). signum 0 이외 값으로는 시험하지 않는다."] },
{ id: "14-4", t: "kmodloader 대기 한도 여유", cls: "일반", setup: "A",
  purpose: "init 의 kmodloader 대기(약 12초)가 넘으면 기다림을 포기하는 구조이므로, 실제 소요 시간의 여유를 측정한다(관찰 시험).",
  basis: "initd/init.c해설 7장(12초 안에 끝나지 않으면 기다림을 포기)",
  pre: ["부팅 후 30분 이내에 수행(dmesg, logread 버퍼가 순환되면 부팅 초기 기록이 사라진다)", "1-3 결과"],
  steps: [["1-3 의 kmodloader 소요 시간을 5회 부팅에서 모은다.", "dmesg | grep kmodloader (부팅마다)"]],
  screen: `[    4.012] kmodloader: loading kernel modules from /etc/modules-boot.d/*
[    4.301] kmodloader: done loading ...`,
  metric: ["5회 최대 소요 시간", "여유율 = (12 - 최대) / 12"],
  pass: ["최대 소요 시간이 6초 이하(여유율 50% 이상)면 합격.", "6초를 넘으면 '주의' 로 비고에 적는다."] },
]},
];
