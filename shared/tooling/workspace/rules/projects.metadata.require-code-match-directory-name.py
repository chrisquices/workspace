"""Match the project code to its directory name exactly."""


def check(path, metadata):
    code = metadata.get("code")
    if isinstance(code, str) and code.strip() and code != path.parent.name:
        raise ValueError(f'Expected code "{path.parent.name}", got "{code}".')
