"""Forbid YAML comments and $comment in the production contract."""

import subprocess


COMMENT_LINES = r"""
source = STDIN.read
prefix = "hash#{Random.bytes(12).unpack1('H*')}_"
unconsumed_hashes = {}
marked = source.each_line.with_index(1).map do |line, number|
  line.gsub("#") do
    id = "#{prefix}#{unconsumed_hashes.size}_"
    unconsumed_hashes[id] = number
    "#" + id
  end
end.join
Psych.parse_stream(marked).each do |node|
  if node.mapping?
    node.children.each_slice(2) do |key, _|
      puts key.start_line + 1 if key.scalar? && key.value == "$comment"
    end
  end
  next unless node.scalar? || node.mapping? || node.sequence?
  node.tag.to_s.scan(/#{prefix}\d+_/) { |id| unconsumed_hashes.delete(id) }
  node.value.scan(/#{prefix}\d+_/) { |id| unconsumed_hashes.delete(id) } if node.scalar?
end
puts unconsumed_hashes.values
"""


def check(root):
    findings = []
    for name in ("contract.yaml", "contract.yml"):
        path = root / name
        if not path.exists() and not path.is_symlink():
            continue
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"{name} must be a regular file.")
        try:
            result = subprocess.run(
                ["ruby", "--disable-gems", "-rpsych", "-e", COMMENT_LINES],
                input=path.read_text(encoding="utf-8-sig"),
                capture_output=True, text=True,
            )
        except (OSError, UnicodeError) as error:
            raise ValueError(f"Cannot inspect {name} ({error}).")
        if result.returncode:
            raise ValueError(f"Cannot parse {name} with Ruby Psych.")
        lines = sorted(set(map(int, result.stdout.splitlines())))
        findings.extend(f"{name}:{line}" for line in lines)

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Replace comments with schema constraints, descriptions or examples.")
