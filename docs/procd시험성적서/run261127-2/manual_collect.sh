# 261127-2 사람 조작 시험 결과 수집 + 원상 복구
echo "=== 6-2  $(date '+%F %T')"; logread | sed -n '/MANUAL START/,$p' | grep -iE 'usb [0-9]|sd [0-9]|\[sd[a-z]\]| sd[a-z][0-9]*:|usb-storage|disconnect' | tail -40
ls -l /dev/sd* 2>&1
echo "=== 6-3"; logread | sed -n '/MANUAL START/,$p' | grep hp-test
echo "=== 7-1 / 7-2"; logread | sed -n '/MANUAL START/,$p' | grep btn-test
echo "=== RESTORE"
rm -rf /etc/rc.button; cp -a /root/rc.button.orig /etc/rc.button
rm -f /etc/hotplug.d/block/99-hptest
diff -r /etc/rc.button /root/rc.button.orig && echo "rc.button restored"; ls /etc/hotplug.d/block/
cat /proc/uptime
echo "=== END"
