# Emit priority and ID as sort keys, followed by the C++ registry entry.
function reject(reason) {
    print FILENAME ": " reason > "/dev/stderr"
    failed = 1
    exit 1
}
function emit() {
    if (!id) return
    printf "%d %s {\"%s\", %d, R\"desc(%s)desc\", %s, %s, %s},\n", priority, id, id, priority, description, symbol, repair, contract
}
FNR == 1 {
    emit()
    name = FILENAME
    sub(/^.*\//, "", name)
    if (name !~ /^cli\.[a-z][a-z0-9]*(-[a-z0-9]+)*\.[a-z][a-z0-9]*(-[a-z0-9]+)*\.(ban|require)(-[a-z0-9]+)+\.p[1-9][0-9]*\.cpp$/)
        reject("invalid rule filename")
    split(name, parts, /[.]/)
    priority = substr(parts[5], 2) + 0
    if (priority > 2147483647) reject("priority exceeds the supported range")
    id = parts[1] "." parts[2] "." parts[3] "." parts[4]
    if (seen[id]++) reject("duplicate rule ID " id)
    symbol = parts[4]
    gsub(/-/, "_", symbol)
    if (symbols[symbol]++) reject("duplicate check function " symbol)
    if ($0 !~ /^\/\/ @description [^[:space:]]/) reject("expected a first-line @description")
    description = substr($0, 17)
    if (index(description, ")desc\"")) reject("invalid description delimiter")
    repair = "false"
    contract = (parts[2] == "source" && parts[3] == "contract") ? "true" : "false"
    next
}
/^\/\/ @autofix$/ {
    if (repair == "true") reject("duplicate @autofix")
    repair = "true"
    next
}
/^\/\/ @requires-contract$/ {
    if (contract == "true") reject("redundant @requires-contract")
    contract = "true"
    next
}
/^\/\/ @/ { reject("unknown or repeated rule metadata") }
END { if (!failed) emit() }
