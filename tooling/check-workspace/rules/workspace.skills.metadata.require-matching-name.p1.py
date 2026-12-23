from helpers.paths import Finding
from helpers.skills import routers


def check(workspace):
    for router in routers(workspace):
        value = router.field(2, "name")
        expected = router.path.parent.name
        if value and value != expected:
            yield Finding(router.path, f"Set line 2 to 'name: {expected}' so the skill name matches its directory exactly. "
                          f"Found {value!r}.", 2)
