# Lumi characters

Each JSON file is a `lumi-character/1` definition: metadata, a complete `lumi-shape/2` model, expression poses, and explicitly allowed abilities. See [the authoring contract](../shape-authoring.md).

The base drawing is the default pose. There is no separate Neutral expression. Lumi declares Curious and Happy. Kitdy retains her original curious-looking model and declares Happy, Angry, and Confused.

The playground discovers every JSON file here. Its expression, movement, attention, and animation controls follow the selected character's declarations. Selecting an active expression again returns to the base pose.

Run `npm run characters:check` after editing assets. Development startup and production builds also run it. Whenever the character schema changes, migrate every file in this directory alongside the engine and documentation. Invalid assets must fail visibly rather than being silently omitted.

The `lumi` ID identifies the playground's default character. Each other ID must be unique. Shape-only generations need to be wrapped as characters before being saved here; the existing JSON editor still accepts standalone shape instructions for temporary previews.
