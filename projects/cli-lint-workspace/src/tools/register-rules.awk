function reject(reason) {
    print file ": " reason > "/dev/stderr"
    failed = 1
    exit 1
}
function emit() {
    if (!file) return
    if (!symbol) reject("missing rule function")
    print "{" symbol ", " (repair ? "fix_" symbol : "nullptr") "},"
}
FNR == 1 {
    emit()
    file = FILENAME
    symbol = ""
    repair = 0
    id = file
    sub(/^.*\//, "", id)
    if (!sub(/\.p[1-9][0-9]*\.cpp$/, "", id) || id !~ /^workspace\.[a-z0-9-]+\.[a-z0-9-]+\.(ban|require)-[a-z0-9-]+$/)
        reject("invalid rule filename")
    if (seen[id]++) reject("duplicate rule ID " id)
}
/^\/\/ @autofix$/ { repair = 1 }
/^void / {
    if (symbol) reject("multiple rule functions")
    split($2, parts, /\(/)
    symbol = parts[1]
    if (symbols[symbol]++) reject("duplicate rule function " symbol)
}
END { if (!failed) emit() }
