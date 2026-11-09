# Skills

- Shared agent workflows and guidance for the workspace.
- Each skill lives in its own directory, named in kebab-case.
- Start with the skill's `SKILL.md`, then follow its instructions for loading supporting files.
- Apply guidance to the current task and the project's actual stack.

## Folder structure

- Every skill has exactly one, two, or three top-level items: `SKILL.md`, optionally `references/`, and optionally `agents/`.
- `SKILL.md` is always required. It contains `name` and `description` frontmatter and the skill's instructions.
- `references/` holds all partials and supporting files. It can contain any number of nested folders.
- `agents/` contains `openai.yaml` and is only included when the user wants the skill to support manual triggering.
- The user decides whether `agents/` should exist. Never infer that decision from the skill's purpose; create or remove it only at the user's direction.
- No other files or folders may exist directly inside a skill. Put all other supporting material under `references/`.

## Maintaining skills

- Keep `SKILL.md` focused on when to use the skill, required documentation, and instructions.
- Put detailed guidance and partials in `references/` and link to them using relative paths.
- Reuse existing shared guidance instead of duplicating it across skills.
- Update links when moving or renaming referenced packages, tooling, or documentation.
