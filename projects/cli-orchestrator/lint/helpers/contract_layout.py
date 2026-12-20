"""Locate contract sections and check their YAML layout against the shared schema."""

from helpers.contract import contract_path, contract_schema, read_contract, record_fields


INDENT = "  "


def line(node):
    return node.start_mark.line


def node_at(node, path):
    for part in path:
        if node.id == "sequence":
            node = node.value[part]
        elif node.id == "mapping":
            node = next((value for key, value in node.value if key.value == part), node)
    return node


def error_location(node, error):
    node = node_at(node, error.path)
    if node.id == "mapping" and error.validator == "pattern":
        for key, _ in node.value:
            if key.value == error.instance:
                return line(key)
    return line(node)


class Section:
    def __init__(self, root, name):
        self.path = contract_path(root)
        document, tree, self.lines = read_contract(self.path)
        validator = contract_schema()
        required = validator.schema["required"]
        if not isinstance(document, dict):
            self.fail(0, f"Start the contract with '{required[0]}:'.")
        order = [key for key in validator.schema["properties"] if key in required or key in document]
        position = order.index(name)
        keys = [key.value for key, _ in tree.value]
        if name not in keys:
            at = line(tree.value[position][0]) if position < len(keys) else len(self.lines)
            self.fail(at, f"Add '{name}:' as section {position + 1}.")
        index = keys.index(name)
        key, self.node = tree.value[index]
        self.start = line(key)
        self.value = document[name]
        self.schema = validator.schema["properties"][name]
        if self.lines[self.start] != f"{name}:":
            self.fail(self.start, f"Write '{name}:' alone at the start of the line.")
        if position == 0:
            if self.start != 0:
                self.fail(0, f"Put '{name}:' on line 1.")
        elif index != position or keys[index - 1] != order[position - 1]:
            self.fail(self.start, f"Put '{name}:' immediately after '{order[position - 1]}:'.")
        if position == len(order) - 1 and index != len(keys) - 1:
            self.fail(line(tree.value[index + 1][0]), f"'{name}:' must be the final section.")
        self.end = len(self.lines)
        if index + 1 < len(keys):
            self.end = line(tree.value[index + 1][0]) - 1
            if self.lines[self.end] or not self.lines[self.end - 1].strip():
                self.fail(self.end, f"Leave exactly one empty line after {name}.")
        elif self.lines and not self.lines[-1].strip():
            self.fail(self.end - 1, "Remove the empty line after the last section.")
        error = next(validator.evolve(schema=self.schema).iter_errors(self.value), None)
        if error:
            message = error.message
            if error.validator == "pattern" and error.validator_value == validator.schema["$defs"]["name"]["pattern"]:
                message = f"Use a kebab-case name instead of {error.instance!r}."
            self.fail(error_location(self.node, error), f"{name}  {message}")
        if line(self.node) != self.start + 1 or self.node.flow_style:
            self.fail(self.start + 1, f"Start {name} on the next line as an indented block.")
        self.check_indent(self.node, len(INDENT))

    def fail(self, index, message):
        raise ValueError(f"{self.path.name}:{index + 1}  {message}")

    def check_record(self, *, require_all):
        try:
            record_fields(self.value, require_all=require_all)
        except ValueError as error:
            key = next(key for key, _ in self.node.value if key.value == "required")
            self.fail(line(key), str(error))

    def check_indent(self, node, indent):
        if node.id == "scalar" or node.flow_style:
            return
        if node.id == "mapping":
            for key, value in node.value:
                if key.start_mark.column != indent:
                    self.fail(line(key), f"Indent {key.value} by {indent} spaces.")
                self.check_indent(value, indent + len(INDENT))
        else:
            bullet = " " * indent + "- "
            for item in node.value:
                if item.start_mark.column != len(bullet) or not self.lines[line(item)].startswith(bullet):
                    self.fail(line(item), f"Indent the dash by {indent} spaces and use one space after it.")
                self.check_indent(item, len(bullet))
