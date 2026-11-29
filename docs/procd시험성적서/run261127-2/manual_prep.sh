# 261127-2 사람 조작 시험 준비 (재부팅 없음). reset 버튼을 기록 전용으로 바꾼다.
[ -d /root/rc.button.orig ] || cp -a /etc/rc.button /root/rc.button.orig
printf '#!/bin/sh\nlogger -t btn-test "BUTTON=$BUTTON ACTION=$ACTION SEEN=$SEEN"\n[ "$ACTION" = pressed ] && exit 2\nexit 0\n' > /etc/rc.button/reset
chmod +x /etc/rc.button/reset
mkdir -p /etc/hotplug.d/block
printf 'logger -t hp-test "block ACTION=$ACTION DEVNAME=$DEVNAME"\n' > /etc/hotplug.d/block/99-hptest
logger -t manual-test "=== MANUAL START $(date '+%F %T')"
echo "PREP OK: reset 버튼은 이제 기록만 합니다 (재부팅/초기화 안 됨)"; cat /etc/rc.button/reset
