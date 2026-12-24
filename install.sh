#!/bin/bash
# HUB75 Smart Clock installer. Run once on a fresh Raspberry Pi OS Lite (Bookworm):
#   bash install.sh

set -euo pipefail

CLOCK_DIR="/opt/hub75-clock"
CONFIG_DIR="/etc/hub75-clock"
REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
MATRIX_DIR="$HOME/rpi-rgb-led-matrix"

if [ "$EUID" -eq 0 ]; then
    echo "[error] Run this as your normal user. It uses sudo where needed."
    exit 1
fi

if ! grep -q bookworm /etc/os-release 2>/dev/null; then
    echo "[warn] Only tested on Raspberry Pi OS Bookworm."
    read -p "Continue anyway? [y/N] " -n 1 -r; echo
    [[ $REPLY =~ ^[Yy]$ ]] || exit 1
fi

# Later library versions add Pi 5 code that does not compile on ARMv6 (Pi Zero W).
if [ "$(uname -m)" = armv6l ]; then
    MATRIX_COMMIT=076c54b
else
    MATRIX_COMMIT=86df760
fi

echo "[1/7] Installing system packages..."
sudo apt-get update -q
sudo apt-get install -y \
    git build-essential cmake pkg-config rsync i2c-tools gpiod \
    libyaml-cpp-dev nlohmann-json3-dev libmosquitto-dev libgpiod-dev \
    python3-yaml python3-serial python3-paho-mqtt   # Python is only for the LD2410 tuner

echo "[2/7] Building the LED matrix library..."
if [ ! -d "$MATRIX_DIR" ]; then
    git clone https://github.com/hzeller/rpi-rgb-led-matrix "$MATRIX_DIR"
    git -C "$MATRIX_DIR" checkout --quiet "$MATRIX_COMMIT"
fi
if [ ! -f "$MATRIX_DIR/lib/librgbmatrix.a" ]; then
    make -C "$MATRIX_DIR/lib" -j"$(nproc)"
fi

echo "[3/7] Configuring hardware interfaces..."
sudo raspi-config nonint do_i2c 0
sudo raspi-config nonint do_serial_hw 0
sudo raspi-config nonint do_serial_cons 1
CONFIG_TXT="/boot/firmware/config.txt"
# Bluetooth holds the UART that the LD2410C needs.
for line in "dtoverlay=disable-bt" "enable_uart=1"; do
    grep -q "^$line" "$CONFIG_TXT" || echo "$line" | sudo tee -a "$CONFIG_TXT" > /dev/null
done
# Onboard audio uses the same PWM hardware as the LED library.
echo "blacklist snd_bcm2835" | sudo tee /etc/modprobe.d/blacklist-rgb-matrix.conf > /dev/null
sudo usermod -a -G dialout,gpio,i2c "$USER"

echo "[4/7] Building the clock..."
cmake -S "$REPO_DIR/clock-cpp" -B "$REPO_DIR/clock-cpp/build"
cmake --build "$REPO_DIR/clock-cpp/build"

echo "[5/7] Installing files..."
sudo mkdir -p "$CLOCK_DIR/fonts" "$CLOCK_DIR/tools" "$CONFIG_DIR"/{themes,sprites,sprite-animations,scenes}
sudo install -m 0755 "$REPO_DIR/clock-cpp/build/hub75_clock" "$CLOCK_DIR/hub75_clock"
sudo install -m 0644 "$REPO_DIR"/fonts/* "$CLOCK_DIR/fonts/"
sudo install -m 0644 "$REPO_DIR/tools/ld2410-tuner.html" "$CLOCK_DIR/tools/"
sudo install -m 0755 "$REPO_DIR/tools/ld2410-tuner.py" "$CLOCK_DIR/tools/"
for dir in themes sprites sprite-animations scenes; do
    sudo rsync -rt --ignore-existing --chmod=D755,F644 "$REPO_DIR/$dir/" "$CONFIG_DIR/$dir/"
done
[ -f "$CONFIG_DIR/animations.yaml" ] \
    || sudo install -m 0644 "$REPO_DIR/clock-cpp/animations.example.yaml" "$CONFIG_DIR/animations.yaml"

echo "[6/7] Installing services..."
sudo tee /etc/systemd/system/hub75-clock.service > /dev/null << EOF
[Unit]
Description=HUB75 Smart Clock
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=$CLOCK_DIR
ExecStart=$CLOCK_DIR/hub75_clock $CONFIG_DIR/config.yaml
Restart=on-failure
RestartSec=5
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
EOF
sudo tee /etc/systemd/system/hub75-ld2410-tuner.service > /dev/null << EOF
[Unit]
Description=HUB75 LD2410 Tuner
After=network-online.target hub75-clock.service
Wants=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=$CLOCK_DIR
ExecStart=/usr/bin/python3 $CLOCK_DIR/tools/ld2410-tuner.py --config $CONFIG_DIR/config.yaml --host 0.0.0.0 --port 8766
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable hub75-clock

echo "[7/7] Configuration..."
if [ -f "$CONFIG_DIR/config.yaml" ]; then
    echo "      Keeping the existing $CONFIG_DIR/config.yaml. Run 'make config' to redo it."
else
    bash "$REPO_DIR/scripts/configure.sh"
fi

echo
echo "Installed. A reboot is needed for the UART, I2C and audio changes."
read -p "Reboot now? [Y/n] " -n 1 -r; echo
if [[ $REPLY =~ ^[Nn]$ ]]; then
    echo "Reboot later, or start the clock now with: make start"
else
    sudo reboot
fi
