"""Build the target registry and stage the checks for each engine."""
import json
import re
import shutil
import sys
from pathlib import Path

work = Path(sys.argv[1])
bundle = work / 'bundle'
rules = Path('src/rules')
workspace = Path.cwd().parents[1]
targets = sorted(group + '/' + path.name for group in ('projects', 'skills')
                 for path in (workspace / group).iterdir() if not path.name.startswith(".") and not path.is_symlink() and path.is_dir())
quote = lambda name: json.dumps(name, ensure_ascii=False)
(work / 'targets.hpp').write_text('static const std::set<std::string> targets = {' +
                                 ','.join(map(quote, targets)) + '};\n')
print(f'Embedded {len(targets)} project and skill targets.')
extensions = dict(native='cpp', eslint='js', phpstan='php', deptrac='php', rector='php', pint='json')
extensions['php-cs-fixer'] = 'php'
native = {}
js = {}
identifiers = {}
for folder in ('config', 'fixers', 'phpstan/checks'):
    (bundle / folder).mkdir(exist_ok=True)
shutil.copy('src/runtimes/php-cs-fixer/php-cs-fixer.php', bundle / 'config')
for group in sorted(rules.iterdir()):
    if not group.is_dir() or group.is_symlink():
        raise SystemExit(f'Invalid rule group: {group}')
    seen = set()
    for file in sorted(group.iterdir()):
        match = re.fullmatch(r'([a-z-]+)\.([a-z0-9-]+)\.([a-z0-9-]+)\.((?:ban|require)(?:-[a-z0-9]+)+)\.p([0-9]+)\.([a-z]+)', file.name)
        if not match or not file.is_file() or file.is_symlink() or not file.stat().st_size:
            raise SystemExit(f'Invalid rule: {file}')
        engine, domain, subject, action, priority, ext = match.groups()
        key = match.groups()[:4]
        if key in seen or extensions.get(engine) != ext:
            raise SystemExit(f'Duplicate rule or invalid engine: {file}')
        seen.add(key)
        if engine == 'native':
            native.setdefault(group.name, []).append((int(priority), file))
            continue
        if engine == 'eslint':
            dest = bundle / 'eslint' / file.name
            js.setdefault(group.name, []).append(file.name)
        elif engine == 'phpstan':
            dest = bundle / 'phpstan/checks' / file.name
            identifier = file.name.replace('-', '')
            if identifier in identifiers:
                raise SystemExit(f'Duplicate PHPStan identifier: {identifier}')
            identifiers[identifier] = file.name
        elif engine == 'php-cs-fixer':
            dest = bundle / 'fixers' / (action + '.php')
        else:
            dest = bundle / 'config' / (engine + '.' + ext)
            identifiers[engine.title()] = file.name
        if dest.exists():
            raise SystemExit(f'Conflicting runtime entry for {file}')
        shutil.copy(file, dest)
for names in js.values():
    names.sort(key=lambda name: int(name.split('.')[4][1:]))
(bundle / 'eslint/groups.json').write_text(json.dumps(js))
(work / 'identifiers.hpp').write_text('static const std::map<std::string,std::string> identifiers = {\n' +
    ''.join('{' + quote(k) + ',' + quote(v) + '},\n' for k,v in identifiers.items()) + '};\n')
# Check only the selected target's documents and paths.
shared = ("markdown.anchors", "markdown.documents", "structure.placeholders",
          "structure.files.require-kebab-case", "structure.directories.require-kebab-case")
for priority, file in native["workspace"]:
    if file.name.startswith(tuple("native." + key + "." for key in shared)):
        native["skill"].append((priority, file))
project_groups = {'project': 'projectRules', 'project-cli': 'cliRules', 'project-site': 'siteRules',
                  'project-site-christopherqc': 'portfolioRules'}
for group, entries in native.items():
    entries.sort()
    includes = ''.join(f'#include "{p.relative_to("src")}"\n' for _,p in entries if p.parent.name == group)
    rows = []
    for priority, file in entries:
        source = file.read_text()
        if group in project_groups:
            name = file.name.split('.')[3].replace('-', '_')
            repair = str('// @autofix' in source).lower()
            contract = str('.source.contract.' in file.name or '// @requires-contract' in source).lower()
            desc = source.splitlines()[0].split('@description ')[1]
            rows.append(f'{{"{file.name}",{priority},{quote(desc)},{name},{repair},{contract}}},')
        if group in ('skill', 'workspace'):
            name = re.search(r'^void (\w+)\(', source, re.M)[1]
            fix = 'fix_' + name if '// @autofix' in source else 'nullptr'
            rows.append(f'{{"{file.name}",{name},{fix}}},')
    if group in project_groups:
        includes += 'namespace cli {const vector<Rule> ' + project_groups[group] + '={\n' + '\n'.join(rows) + '\n};}\n'
    if group in ('skill', 'workspace'):
        includes += 'namespace workspace {static const DirectoryRule ' + group + 'Checks[]={\n' + '\n'.join(rows) + '\n};}\n'
    (work / (group + '-rules.hpp')).write_text(includes)
