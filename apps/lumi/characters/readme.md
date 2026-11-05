# Lumi characters

Each JSON file is a `lumi-character/1` definition: metadata, a complete `lumi-shape/2` model, expression poses, and explicitly allowed abilities. See [the authoring contract](../shape-authoring.md).

The base drawing is the default pose. There is no separate Neutral expression. Lumi declares Curious and Happy. Kitdy retains her original curious-looking model and declares Happy, Angry, and Confused.

The playground discovers every JSON file here. Each independent object has its own draggable card, titled with its character's name, with expression, movement, attention, and animation controls following that character's declarations. Selecting an active expression again returns to the base pose. The Scene card adds instances; a character card's Characters section transforms only that instance. Duplicate characters have separate controls and numbered card titles.

Run `npm run characters:check` after editing assets. Development startup and production builds also run it. Whenever the character schema changes, migrate every file in this directory alongside the engine and documentation. Invalid assets must fail visibly rather than being silently omitted.

The playground initially creates Lumi and Kitdy side by side. Character asset IDs must be unique in this folder; scene instance IDs are separate, so the same asset can create multiple independent objects. Shape-only generations need to be wrapped as characters before being saved here; the Scene and object JSON editors still accept standalone shape instructions for temporary previews. The scene milestone changes no asset schema, so these JSON files require no migration.
