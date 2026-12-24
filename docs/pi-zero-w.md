# HUB75 Smart Clock: Raspberry Pi Zero W Build Notes

The clock runs on a Pi Zero W, and `install.sh` handles the differences below.

---

## Why Pi Zero W Needs Extra Steps

The Pi Zero W uses an ARMv6 processor. Recent versions of the `rpi-rgb-led-matrix` library include code for the Raspberry Pi 5's RP1 chip which fails to compile on ARMv6. `install.sh` works around this by pinning to commit `076c54b`, the last version before RP1 support was added.

---

## Hardware Differences

| | Pi Zero W | Pi 4 |
|--|--|--|
| Architecture | ARMv6 32-bit | ARMv8 64-bit |
| gpio_slowdown | 2 | 4 |
| UART port | /dev/serial0 | /dev/ttyAMA0 |
| Performance | Slower, some lag on config changes | Fast, very responsive |
| LED library | Pinned to `076c54b` | Pinned to `86df760` |

---

## OS

Use **Raspberry Pi OS Lite (32-bit, Bookworm)**. Do NOT use 64-bit on Pi Zero W. It is not supported on ARMv6.

---

## Updating without the wait

Building on the Zero takes very long. You can build on a faster machine and hand the Zero the finished program:

```bash
# on the Zero, with hub75_clock.new and hub75_clock.new.sha256 copied over
PREBUILT=~/hub75_clock.new bash scripts/update-clock.sh
```

Make the checksum file on the build machine with `sha256sum hub75_clock.new > hub75_clock.new.sha256`. A 32-bit Pi 4 can build it: point `RGB_MATRIX_DIR` at a copy of the Zero's own LED library, and compile for ARMv6:

```bash
cmake -S clock-cpp -B /tmp/zero -DRGB_MATRIX_DIR=/path/to/zero/rpi-rgb-led-matrix \
  -DCMAKE_CXX_FLAGS='-march=armv6+fp -mfpu=vfp -mfloat-abi=hard'
cmake --build /tmp/zero
readelf -A /tmp/zero/hub75_clock | grep CPU_arch   # must say v6
```

---

## Config Changes for Pi Zero W

In `/etc/hub75-clock/config.yaml`:

```yaml
panel:
  gpio_slowdown: 2  # Pi Zero W value

sensors:
  ld2410_port: /dev/serial0  # Pi Zero W UART
```

---

## Performance Notes

The Pi Zero W has a single 1 GHz core. The clock runs there, but usually below the configured frame rate.

Things that can still add load:

- Receiving lots of MQTT messages (gate data, engineering mode)
- Changing weather condition or theme inputs rapidly

The pre-drawn scenes are light: they are stored as small changes from one picture to the next.

For best performance on Zero W:
- Keep `engineering_mode` off unless actively tuning
- Set `sensors.lux_interval: 60` (already default)

---

## UART on Pi Zero W

Enable UART the same way as Pi 4 via `raspi-config`. The port will be `/dev/serial0` which is a symlink to the correct UART device.

If you have Bluetooth issues (Zero W has BT on the main UART), disable it:

```bash
sudo systemctl disable hciuart
```

Add to `/boot/firmware/config.txt`:
```
dtoverlay=disable-bt
enable_uart=1
```
