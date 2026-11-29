# procd 기능 시험 261127-2 (절차서 v1.1) - 보드에서 실행 (ssh root@보드 'sh -s' < 이 파일)
# 비파괴 항목만. 재부팅/리셋/초기화/업그레이드/워치독 정지/버튼/USB 는 하지 않음.
# 시험용 파일은 끝에서 모두 지운다.
T() { echo; echo "=== $1  $(date '+%F %T')  up=$(cut -d' ' -f1 /proc/uptime)"; }

T INFO
ubus call system board; uname -r; ip -4 addr show br-lan 2>/dev/null | grep inet; opkg list-installed 2>/dev/null | grep -E '^(procd|uxc)'; cat /proc/cmdline

T 1-1
mount | grep -E ' on /(proc|sys|dev|dev/pts|tmp) '

T 1-2
ls -l /proc/1/exe; tr '\0' ' ' < /proc/1/cmdline; echo
dmesg | grep -E 'init:|procd:' | head -20
tr '\0' '\n' < /proc/1/environ | grep -E '^(PREINIT|WDTFD|DBGLVL)=' || echo "(PREINIT/WDTFD/DBGLVL 없음)"

T 1-3
ls /etc/modules-boot.d/; dmesg | grep kmodloader

T 2-1
dmesg | grep -E 'procd: - (early|ubus|init) -'; logread | grep 'init complete' | tail -2

T 2-2
cat /proc/uptime; date

T 2-3
pgrep -l udevtrigger || echo none

T 3-1
cat /etc/inittab; ps w | grep -E 'ttyS0|askfirst|login|-ash' | grep -v grep

T 4-1
ls -l /etc/rc.d/
for l in /etc/rc.d/[SK]*; do [ -x "$l" ] || echo "BROKEN $l"; done; echo check-done
echo "S=$(ls /etc/rc.d/S* | wc -l) K=$(ls /etc/rc.d/K* | wc -l)"

T 4-2
logread | grep -E 'procd: (start|stop) /etc/rc.d/S' | head -5 || true
echo "debug start/stop lines: $(logread | grep -cE 'procd: (start|stop) /etc/rc.d/S')"

T 4-4
logread | grep -E 'stop /etc/rc.d/S|init complete' | tail -3

T 5-1
ubus -v list service
ubus call service list | grep -E '^\s"[a-z]' | head -40
ubus call service list | grep -c '"running": true'
ubus call service list | grep -B3 '"running": false' || echo all-running

# ---- procdtest 설치
cat > /etc/init.d/procdtest <<'EOF'
#!/bin/sh /etc/rc.common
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
		;;
	esac
	procd_set_param env FOO="$foo"
	procd_set_param stdout 1
	procd_set_param stderr 1
	procd_close_instance
}
EOF
chmod +x /etc/init.d/procdtest; rm -f /tmp/procdtest.mode /tmp/procdtest.foo

T 5-2
/etc/init.d/procdtest start; sleep 1; ubus call service list '{"name":"procdtest"}'; pgrep -f hello-procd
/etc/init.d/procdtest stop; sleep 1; ubus call service list '{"name":"procdtest"}'; pgrep -f hello-procd || echo stopped

T 5-3
/etc/init.d/procdtest start; sleep 1
P1=$(pgrep -f hello-procd); /etc/init.d/procdtest restart; sleep 1; P2=$(pgrep -f hello-procd); echo "restart: $P1 -> $P2"
/etc/init.d/procdtest reload; sleep 1; P3=$(pgrep -f hello-procd); echo "reload-same: $P2 -> $P3"
echo zzzz > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P4=$(pgrep -f hello-procd); echo "reload-changed: $P3 -> $P4"
tr '\0' '\n' < /proc/$P4/environ | grep FOO
rm -f /tmp/procdtest.foo; /etc/init.d/procdtest restart; sleep 1

T 5-8
P=$(pgrep -f hello-procd); tr '\0' '\n' < /proc/$P/environ | grep FOO; grep -E '^(Uid|PPid)' /proc/$P/status

T 5-4
ubus call service list '{"name":"procdtest","verbose":true}' | grep -A4 respawn
P1=$(pgrep -f hello-procd); kill -9 $P1; echo "killed $P1 at $(date +%T)"
for i in 1 2 3 4 5 6 7 8; do sleep 1; echo "$(date +%T) $(pgrep -f hello-procd)"; done

T 5-6
logread | grep hello-procd | tail -3

T 5-5
echo crash > /tmp/procdtest.mode; /etc/init.d/procdtest restart; sleep 12
logread | grep -i 'crash loop' | tail -2; ubus call service list '{"name":"procdtest"}'
rm -f /tmp/procdtest.mode

T 5-7
echo ignore_term > /tmp/procdtest.mode; /etc/init.d/procdtest restart; sleep 1; P=$(pgrep -f 'trap'); echo "pid=$P"
date +%T; /etc/init.d/procdtest stop; for i in 1 2 3 4 5 6; do sleep 1; echo "$(date +%T) $(ls -d /proc/$P 2>/dev/null)"; done
rm -f /tmp/procdtest.mode

T 14-1
/etc/init.d/procdtest start; sleep 1
P1=$(pgrep -f hello-procd); echo abce > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P2=$(pgrep -f hello-procd); echo "last-char: $P1 -> $P2"; tr '\0' '\n' < /proc/$P2/environ | grep FOO
echo abxy > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P3=$(pgrep -f hello-procd); echo "last-2: $P2 -> $P3"; tr '\0' '\n' < /proc/$P3/environ | grep FOO
echo zbxy > /tmp/procdtest.foo; /etc/init.d/procdtest reload; sleep 1; P4=$(pgrep -f hello-procd); echo "first-char: $P3 -> $P4"; tr '\0' '\n' < /proc/$P4/environ | grep FOO
/etc/init.d/procdtest stop; rm -f /tmp/procdtest.foo /etc/init.d/procdtest

T 5-9
OLD=$(uci get system.@system[0].hostname); echo "old=$OLD"
uci set system.@system[0].hostname=procdtest; uci commit system; cat /proc/sys/kernel/hostname
reload_config; sleep 3; cat /proc/sys/kernel/hostname
echo "--- after 10s:"; sleep 7; cat /proc/sys/kernel/hostname
echo "--- system service triggers:"; ubus call service list '{"name":"system","verbose":true}' | grep -A12 triggers | head -20
echo "--- direct /etc/init.d/system reload:"; /etc/init.d/system reload; sleep 2; cat /proc/sys/kernel/hostname
uci set system.@system[0].hostname="$OLD"; uci commit system; reload_config; sleep 3; /etc/init.d/system reload; sleep 2; cat /proc/sys/kernel/hostname

T 6-1
ls -l /dev/console /dev/null /dev/ttyS0 /dev/watchdog /dev/mmcblk0 2>&1
for u in /sys/class/*/*/uevent /sys/block/*/uevent; do n=$(grep ^DEVNAME= $u 2>/dev/null | cut -d= -f2); [ -n "$n" ] && [ ! -e /dev/$n ] && echo MISSING $n; done; echo scan-done

T 6-4
ubus list | grep '^hotplug\.'
mkdir -p /etc/hotplug.d/iface; printf 'logger -t hpd-test "A=$ACTION I=$INTERFACE LDP=$LD_PRELOAD"\n' > /etc/hotplug.d/iface/99-hpdtest
ubus call hotplug.iface call '{"env":["ACTION=ifup","INTERFACE=testif","LD_PRELOAD=/tmp/x.so"]}'; sleep 1; logread | grep hpd-test | tail -2

T 14-2
printf 'logger -t hpsp-test run\n' > '/etc/hotplug.d/iface/99-hp space'
ubus call hotplug.iface call '{"env":["ACTION=ifup","INTERFACE=testif"]}'; sleep 1; logread | grep -E 'hpsp-test|99-hp' | tail -3
rm -f '/etc/hotplug.d/iface/99-hp space' /etc/hotplug.d/iface/99-hpdtest

T 6-5
zcat /proc/config.gz 2>/dev/null | grep FW_LOADER_USER_HELPER || echo no-config.gz
dmesg | grep -iE 'firmware|mt79' | head -15
dmesg | grep -iE 'firmware.*(fail|error)|direct firmware load .* failed' || echo no-fail
ls /sys/class/ieee80211/ 2>&1

T 7-0
ls -l /etc/rc.button/ 2>&1; cat /etc/rc.button/reset 2>/dev/null | head -40

T 8-1
ubus list | grep -E '^(system|service|container|hotplug\.)'; ubus -v list system

T 8-2
ubus call system board; cat /tmp/sysinfo/model /tmp/sysinfo/board_name 2>&1; cat /proc/sys/kernel/hostname; grep -E 'DISTRIB_(RELEASE|REVISION|TARGET)' /etc/openwrt_release

T 8-3
ubus call system info; cat /proc/uptime; grep -E 'MemTotal|MemAvailable' /proc/meminfo

T 8-4
sleep 1000 & P=$!; echo $P
ubus call system signal "{\"pid\":$P,\"signum\":15}"; sleep 1; ls -d /proc/$P 2>/dev/null || echo terminated

T 14-3
ubus call system signal '{"pid":4294967295,"signum":0}'; echo rc=$?
ubus call system signal '{"pid":99999,"signum":0}'; echo rc=$?
echo '--- ACL:'; grep -l '"system"' /usr/share/acl.d/*.json 2>/dev/null; grep -h -B2 -A3 'signal' /usr/share/acl.d/*.json 2>/dev/null | head -20

T 9-1
ubus call system watchdog; ls -l /proc/1/fd | grep watchdog; dmesg | grep -iE 'watchdog|wdt'

T 9-2
ubus call system watchdog '{"timeout":60}'
ubus call system watchdog '{"frequency":40}'
ubus call system watchdog '{"frequency":5,"timeout":3}'
ubus call system watchdog '{"frequency":5,"timeout":30}'

T 10-4
kill -HUP 1; sleep 2; cat /proc/uptime; logread | tail -3; dmesg | tail -3

T 12-1
dmesg | grep 'procd:' | head; logread | grep 'procd:' | head -5

T 13-1
opkg list-installed 2>/dev/null | grep -E '^(procd-ujail|procd-seccomp|uxc) '; ls -l /sbin/ujail /sbin/utrace /sbin/uxc 2>&1; ls /proc/self/ns/

T 13-2
[ -x /sbin/ujail ] && ujail -n jtest -p -- /bin/ls / 2>&1 | head -20; echo '--- host:'; ls /

T 13-5
[ -x /sbin/uxc ] && uxc list; ubus call container list

T 11-2
dd if=/dev/urandom of=/tmp/bad.itb bs=1k count=2048 2>/dev/null
ubus call system validate_firmware_image '{"path":"/tmp/bad.itb"}'
sysupgrade -T /tmp/bad.itb; echo rc=$?
rm -f /tmp/bad.itb

T 13-3
cat > /etc/init.d/procdtest <<'EOF2'
#!/bin/sh /etc/rc.common
START=99
USE_PROCD=1
start_service() {
	procd_open_instance
	procd_set_param command /bin/sh -c 'while true; do echo "hello-procd jail"; sleep 5; done'
	procd_add_jail procdtest log
	procd_set_param stdout 1
	procd_close_instance
}
EOF2
chmod +x /etc/init.d/procdtest; /etc/init.d/procdtest start; sleep 3
ubus call service list '{"name":"procdtest","verbose":true}' | head -40
P=$(pgrep -f 'hello-procd jail' | tail -1); echo "pid=$P"
ls -l /proc/1/ns/mnt; [ -n "$P" ] && ls -l /proc/$P/ns/mnt; ps w | grep '[u]jail'
logread | grep 'hello-procd jail' | tail -2
/etc/init.d/procdtest stop; rm -f /etc/init.d/procdtest

T 13-4
ls /etc/seccomp/ 2>&1
for f in /etc/seccomp/*.json; do n=$(basename $f .json); p=$(pidof $n | cut -d' ' -f1); [ -n "$p" ] && echo "$n pid=$p $(grep -E '^Seccomp:' /proc/$p/status)"; done 2>/dev/null
for p in $(pidof netifd dnsmasq rpcd ubusd logd 2>/dev/null); do echo "$(cat /proc/$p/comm) $(grep -E '^Seccomp:' /proc/$p/status)"; done

T 14-4
dmesg | grep kmodloader

T CLEANUP
ls /etc/init.d/procdtest /etc/hotplug.d/iface/99-hp* 2>&1; uci get system.@system[0].hostname; ubus call system watchdog
T END
