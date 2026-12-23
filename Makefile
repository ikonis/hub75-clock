# HUB75 Clock. Run from the repo root on the Pi: make <target>

.PHONY: update logs restart status stop start config install ld2410-tuner

update:
	bash scripts/update-clock.sh

logs:
	sudo journalctl -u hub75-clock -f --no-pager

restart:
	sudo systemctl restart hub75-clock

status:
	systemctl status hub75-clock --no-pager

stop:
	sudo systemctl stop hub75-clock

start:
	sudo systemctl start hub75-clock

config:
	bash scripts/configure.sh

install:
	bash install.sh

ld2410-tuner:
	python3 tools/ld2410-web-tuner.py --host 0.0.0.0 --web-port 8766
