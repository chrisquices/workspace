.PHONY: build serve check

build:
	sh scripts/build.sh

serve:
	python3 scripts/serve.py

check:
	sh -n scripts/build.sh
	python3 -c 'import ast; from pathlib import Path; ast.parse(Path("scripts/serve.py").read_text())'
