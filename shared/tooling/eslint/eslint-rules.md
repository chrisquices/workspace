# Vue flat/recommended — complete review list

Implementation was subsequently authorized. Current specifications and implementation paths are in [approved.md](approved.md); unresolved implementation items are in [pending.md](pending.md). Review decisions below are retained as history. Native presets remain disabled.

Source: installed `eslint-plugin-vue` 10.12.0, `configs/flat/base.js`, `vue3-essential.js`, `vue3-strongly-recommended.js`, and `vue3-recommended.js`. **118 rules: 2 base + 83 essential + 25 strongly recommended + 8 recommended.** No Stylistic, core ESLint, TypeScript preset, or non-preset Vue rules are included.

This is a fresh review. Earlier approvals, rejections, custom implementations, and the old Processed list do not decide this queue. **Numbered review complete: 116/118 approved or rejected; 2 deferred.** Items 096 and 111 are deferred in `/Users/christopher/Projects/workspace/TODO.md`; items 097–105, 107–110, and 113–115, and 118 are approved and recorded in approved.md. Items 001–003, 038, 041, 072, 077, 088, 095, 106, 112, 116, and 117 rejected; 004–037, 039–040, 042–071, 073–076, 078–087, and 089–094 approved and recorded in approved.md; No numbered proposals remain; deferred items still need final specifications. User instructions: automatically reject any JSX-related rule; preserve `deprecated` in proposed custom filenames for deprecated native rules; automatically approve deprecated-API rules.

Each item gives the native rule name, a proposed custom filename, its behavior/defaults/exceptions, and before/after examples. Names below retain the original proposals; current approved names and implementation status are linked per item. Proposed rule folder: `general`; scope: all Vue files across apps and shared packages, limited to the syntax each native rule recognizes. Priority P1 covers code/token rules, P2 ordering, P3 whitespace.

Examples isolate the named rule. They are not whole components passing every rule simultaneously. Some preset rules overlap or disagree (for example valid-v-is versus no-deprecated-v-is); all are included separately. Before/after shows a possible manual correction, not a promise of safe autofixing. Infrastructure examples show diagnostic effects rather than a required source rewrite.

Review one item at a time in the order below. Approval copies a complete, independent specification into `approved.md`, including the chosen filename, native source/version, behavior, examples, scope, exceptions, user changes, overlap decisions, and intended fix policy. Rejection excludes the item from approved.md and is recorded in the review progress. After each decision, immediately present the next item. The later bulk implementation instruction supersedes the original review-only phase.

## Rules

### 001. vue/comment-directive

**Decision:** Rejected. Do not implement or add to approved.md.

**Proposed custom name:** `vue-templates-require-comment-directive-support-P1.js`

**Description:** Makes ESLint enable/disable comments inside Vue templates work with the Vue processor: eslint-disable, eslint-enable, eslint-disable-line, and eslint-disable-next-line, optionally restricted to named rules. This is lint infrastructure, not a restriction on component code. Unused-disable reporting is off by default. The example deliberately suppresses a named diagnostic; it does not repair the underlying markup. A future custom equivalent must preserve processor integration rather than merely accept comment syntax.

**Before**
```vue
<template>
  <div v-html="trustedHtml" />
</template>
<!-- vue/no-v-html is reported. -->
```

**After**
```vue
<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div v-html="trustedHtml" />
</template>
<!-- That one vue/no-v-html report is suppressed. -->
```

### 002. vue/jsx-uses-vars

**Decision:** Rejected under the user's instruction to automatically reject JSX-related rules.

**Proposed custom name:** `vue-scripts-require-jsx-variable-usage-tracking-P1.js`

**Description:** Marks identifiers referenced as JSX component tags as used, preventing false unused-variable reports from compatible unused-variable rules. Covers component identifiers and JSX member-expression roots; it does not enforce naming or remove code. This is infrastructure and requires JSX-capable parsing. Before/after demonstrates diagnostic behavior with identical source.

**Before**
```jsx
import MyButton from './MyButton.vue'
const renderButton = () => <MyButton />
// Without JSX usage tracking, MyButton can be reported unused.
```

**After**
```jsx
import MyButton from './MyButton.vue'
const renderButton = () => <MyButton />
// With JSX usage tracking, the tag counts as a use of MyButton.
```

### 003. vue/multi-word-component-names

**Decision:** Rejected. Do not implement or add to approved.md.

**Proposed custom name:** `vue-scripts-require-multi-word-component-names-P1.js`

**Description:** Requires multi-word component names, considering explicit names, registrations, and inferred Vue filenames when no explicit name is present. Exempts App/app and Vue built-ins; the preset supplies no extra ignored names. A rename must update imports/registrations/usages manually. It does not require every component to declare an explicit name.

**Before**
```vue
<script setup>
defineOptions({ name: 'Todo' })
</script>
```

**After**
```vue
<script setup>
defineOptions({ name: 'TodoItem' })
</script>
```

### 004. vue/no-arrow-functions-in-watch

**Implementation:** Covered by [js-functions-ban-arrow-syntax-P1.js](rules/general/js-functions-ban-arrow-syntax-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-arrow-watch-option-handlers-P1.js`

**Description:** Rejects arrow functions used as Options API watch handlers, including handler properties, because they do not receive the component this binding. It does not ban arrow callbacks passed to Composition API watch()/watchEffect().

**Before**
```javascript
export default {
  watch: { query: () => { this.search() } },
}
```

**After**
```javascript
export default {
  watch: { query() { this.search() } },
}
```

### 005. vue/no-async-in-computed-properties

**Implementation:** Written: [vue-scripts-ban-async-computed-getters-P1.js](rules/general/vue-scripts-ban-async-computed-getters-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-async-computed-getters-P1.js`

**Description:** Rejects asynchronous work in recognized computed getters: async functions, await, Promise-related operations and timer scheduling. Covers Options API computed properties and recognized Composition API computed calls, including getter objects. Setters are not getters. No ignored object names are configured; restructuring asynchronous work is manual.

**Before**
```javascript
import { computed } from 'vue'
const label = computed(async () => await loadLabel())
```

**After**
```javascript
import { computed, ref } from 'vue'
const loadedLabel = ref('')
async function refreshLabel() {
  loadedLabel.value = await loadLabel()
}
const label = computed(() => loadedLabel.value)
// Call refreshLabel at the appropriate lifecycle/action boundary.
```

### 006. vue/no-child-content

**Implementation:** Written: [vue-templates-ban-child-content-with-v-text-or-v-html-P1.js](rules/general/vue-templates-ban-child-content-with-v-text-or-v-html-P1.js).

**Decision:** Approved with the user-requested filename explicitly naming v-text and v-html. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-child-content-with-v-text-or-v-html-P1.js`

**Description:** Rejects child content on elements using v-html or v-text because those directives overwrite it. The preset has no additional custom overwrite directives. Choose which content to retain manually; the example retains the directive value.

**Before**
```vue
<div v-text="message">Fallback message</div>
```

**After**
```vue
<div v-text="message" />
```

### 007. vue/no-computed-properties-in-data

**Implementation:** Written: [vue-scripts-ban-computed-access-in-data-initializers-P1.js](rules/general/vue-scripts-ban-computed-access-in-data-initializers-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-computed-access-in-data-initializers-P1.js`

**Description:** Rejects access to component computed properties during Options API data() initialization, before computed initialization. It does not ban computed() generally. Move derived state into computed properties or use independently available initial values.

**Before**
```javascript
export default {
  data() { return { initial: this.total } },
  computed: { total() { return 2 } },
}
```

**After**
```javascript
export default {
  data() { return { initial: 2 } },
  computed: { total() { return this.initial } },
}
```

### 008. vue/no-deprecated-data-object-declaration

**Implementation:** Written: [vue-scripts-ban-deprecated-data-option-object-literals-P1.js](rules/general/vue-scripts-ban-deprecated-data-option-object-literals-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-data-option-object-literals-P1.js`

**Description:** Rejects object-valued component data options removed in Vue 3. Use a function returning the object so each component instance gets its own data. This is a deprecated-API check, included even though current conventions use script setup.

**Before**
```javascript
export default { data: { count: 0 } }
```

**After**
```javascript
export default { data() { return { count: 0 } } }
```

### 009. vue/no-deprecated-delete-set

**Implementation:** Written: [vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js](rules/general/vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js`

**Description:** Rejects recognized Vue.set/Vue.delete and instance $set/$delete APIs removed in Vue 3. Vue 3 proxies observe ordinary assignment and deletion. This does not authorize mutating readonly state or props.

**Before**
```javascript
this.$set(this.items, 'selected', item)
this.$delete(this.items, 'old')
```

**After**
```javascript
this.items.selected = item
delete this.items.old
```

### 010. vue/no-deprecated-destroyed-lifecycle

**Implementation:** Written: [vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js](rules/general/vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js`

**Description:** Rejects beforeDestroy and destroyed component lifecycle option names. Their Vue 3 replacements are beforeUnmount and unmounted; preserve hook bodies.

**Before**
```javascript
export default {
  beforeDestroy() { disconnect() },
  destroyed() { release() },
}
```

**After**
```javascript
export default {
  beforeUnmount() { disconnect() },
  unmounted() { release() },
}
```

### 011. vue/no-deprecated-dollar-listeners-api

**Implementation:** Written: [vue-scripts-ban-deprecated-dollar-listeners-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-listeners-P1.js).

**Decision:** Approved with `deprecated` retained in the filename. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-dollar-listeners-P1.js`

**Description:** Rejects removed $listeners access in scripts/templates. Vue 3 includes undeclared listeners in $attrs, so forwarding commonly uses v-bind="$attrs". Review inheritAttrs and declared emits to avoid double forwarding; v-on="$attrs" is not an equivalent replacement.

**Before**
```vue
<Child v-bind="$attrs" v-on="$listeners" />
```

**After**
```vue
<Child v-bind="$attrs" />
```

### 012. vue/no-deprecated-dollar-scopedslots-api

**Implementation:** Written: [vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js`

**Description:** Rejects removed $scopedSlots access. Vue 3 unifies slots under $slots, whose entries are functions. Preserve slot arguments when replacing the property.

**Before**
```javascript
this.$scopedSlots.default({ item })
```

**After**
```javascript
this.$slots.default({ item })
```

### 013. vue/no-deprecated-events-api

**Implementation:** Written: [vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js](rules/general/vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js`

**Description:** Rejects removed instance $on, $off, and $once event-bus methods. Native detection targets calls on this (or recognized aliases) in Vue component objects, not arbitrary child refs; optional calls are exempt. $emit is still supported. Choose an explicit component event, shared state, or a separately designed event emitter; the rule does not mandate a new dependency. Example moves handling of a child's own emitted event into a parent listener; restructuring is manual.

**Before**
```vue
<script>
export default {
  mounted() { this.$on('saved', this.onSaved) },
  methods: { onSaved() { refresh() } },
}
</script>
<!-- Child component subscribes to its own saved event. -->
```

**After**
```vue
<!-- Parent handles the Child's saved event. -->
<script>
export default { methods: { onSaved() { refresh() } } }
</script>
<template><Child @saved="onSaved" /></template>
```

### 014. vue/no-deprecated-filter

**Implementation:** Written: [vue-templates-ban-deprecated-filter-syntax-P1.js](rules/general/vue-templates-ban-deprecated-filter-syntax-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-filter-syntax-P1.js`

**Description:** Rejects Vue 2 template filter syntax removed in Vue 3. Replace filter pipelines with function calls or computed values; retain evaluation order and arguments.

**Before**
```vue
<span>{{ price | currency }}</span>
```

**After**
```vue
<span>{{ currency(price) }}</span>
```

### 015. vue/no-deprecated-functional-template

**Implementation:** Written: [vue-files-ban-deprecated-functional-template-attribute-P1.js](rules/general/vue-files-ban-deprecated-functional-template-attribute-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-files-ban-deprecated-functional-template-attribute-P1.js`

**Description:** Rejects the obsolete functional attribute on an SFC template. Removing it changes the component model; migrate functional-context references such as props/listeners explicitly. Example uses a component without context-dependent expressions.

**Before**
```vue
<template functional><span>Hello</span></template>
```

**After**
```vue
<template><span>Hello</span></template>
```

### 016. vue/no-deprecated-html-element-is

**Implementation:** Written: [vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js](rules/general/vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js`

**Description:** Rejects static is and bound :is on known native HTML/SVG/MathML elements as legacy Vue component syntax. Static values beginning vue: are exempt; dynamic :is on native elements is still reported. Component/custom tag names outside the known native lists are exempt. The source does not inspect defineCustomElement registrations. Prefer a component tag or <component :is="..."> in SFC templates.

**Before**
```vue
<div is="UserCard" />
```

**After**
```vue
<UserCard />
```

### 017. vue/no-deprecated-inline-template

**Implementation:** Written: [vue-templates-ban-deprecated-inline-template-attributes-P1.js](rules/general/vue-templates-ban-deprecated-inline-template-attributes-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-inline-template-attributes-P1.js`

**Description:** Rejects the removed inline-template component attribute. Move the child-owned markup into the child component or intentionally redesign it as a slot. Removing the attribute alone does not preserve the old scope.

**Before**
```vue
<!-- Parent.vue -->
<Child inline-template><div>{{ childMessage }}</div></Child>
```

**After**
```vue
<!-- Parent.vue -->
<Child />
<!-- Child.vue template -->
<template><div>{{ childMessage }}</div></template>
```

### 018. vue/no-deprecated-model-definition

**Implementation:** Written: [vue-scripts-ban-deprecated-model-options-P1.js](rules/general/vue-scripts-ban-deprecated-model-options-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-model-options-P1.js`

**Description:** Rejects the Vue 2 model component option. Vue 3 uses modelValue/update:modelValue by default or explicit named v-model contracts. The preset does not enable the allowVue3Compat exception. Migrate the parent binding and child event/prop together.

**Before**
```javascript
export default {
  model: { prop: 'checked', event: 'change' },
  props: { checked: Boolean },
}
```

**After**
```javascript
export default {
  props: { modelValue: Boolean },
  emits: ['update:modelValue'],
}
// Update internal checked/change references to the new contract.
```

### 019. vue/no-deprecated-props-default-this

**Implementation:** Written: [vue-props-ban-deprecated-this-in-default-factories-P1.js](rules/general/vue-props-ban-deprecated-this-in-default-factories-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-ban-deprecated-this-in-default-factories-P1.js`

**Description:** Rejects component this access inside prop default factories, which no longer receive the component instance in Vue 3. Use the factory props parameter or an appropriate imported dependency; the example derives one default from another supplied prop.

**Before**
```javascript
export default {
  props: {
    fallback: String,
    label: { type: String, default() { return this.fallback } },
  },
}
```

**After**
```javascript
export default {
  props: {
    fallback: String,
    label: { type: String, default(props) { return props.fallback } },
  },
}
```

### 020. vue/no-deprecated-router-link-tag-prop

**Implementation:** Written: [vue-templates-ban-deprecated-router-link-tag-props-P1.js](rules/general/vue-templates-ban-deprecated-router-link-tag-props-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-router-link-tag-props-P1.js`

**Description:** Rejects the removed RouterLink tag prop. Use the standard anchor output or the custom scoped-slot API to choose an element. A custom button must call navigate and preserve required accessibility behavior.

**Before**
```vue
<RouterLink to="/settings" tag="button">Settings</RouterLink>
```

**After**
```vue
<RouterLink to="/settings" custom v-slot="{ navigate }">
  <button type="button" @click="navigate">Settings</button>
</RouterLink>
```

### 021. vue/no-deprecated-scope-attribute

**Implementation:** Written: [vue-templates-ban-deprecated-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-scope-attributes-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-scope-attributes-P1.js`

**Description:** Rejects the deprecated scope attribute on slot templates. Replace it with v-slot/# slot bindings, preserving the binding pattern and ownership.

**Before**
```vue
<List><template scope="slotProps">{{ slotProps.item }}</template></List>
```

**After**
```vue
<List><template #default="slotProps">{{ slotProps.item }}</template></List>
```

### 022. vue/no-deprecated-slot-attribute

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). The approved policy exempts genuine web-component slot assignment, while the native detector does not. No authoritative custom-element registration/configuration source is available in the current rule architecture; broad hyphenated-tag exemptions would also hide Vue violations.

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-slot-attributes-P1.js`

**Description:** Rejects the deprecated slot attribute used for Vue named-slot distribution. Replace it with a child <template #name>. The native rule has web-component exclusions; preserve genuine native/custom-element slot assignment rather than treating every HTML slot attribute as a Vue directive.

**Before**
```vue
<Card><h2 slot="header">Title</h2></Card>
```

**After**
```vue
<Card><template #header><h2>Title</h2></template></Card>
```

### 023. vue/no-deprecated-slot-scope-attribute

**Implementation:** Written: [vue-templates-ban-deprecated-slot-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-slot-scope-attributes-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-slot-scope-attributes-P1.js`

**Description:** Rejects deprecated slot-scope bindings. Use v-slot/# syntax on the owning component or child template; retain destructuring and slot-local references.

**Before**
```vue
<List><template slot-scope="{ item }">{{ item }}</template></List>
```

**After**
```vue
<List><template #default="{ item }">{{ item }}</template></List>
```

### 024. vue/no-deprecated-v-bind-sync

**Implementation:** Written: [vue-templates-ban-deprecated-sync-binding-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-sync-binding-modifiers-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-sync-binding-modifiers-P1.js`

**Description:** Rejects Vue 2 v-bind.sync. Use a named v-model in Vue 3 and ensure the child implements the corresponding prop/update event. This is not a blanket replacement for ordinary one-way bindings.

**Before**
```vue
<Dialog :visible.sync="open" />
```

**After**
```vue
<Dialog v-model:visible="open" />
```

### 025. vue/no-deprecated-v-is

**Implementation:** Written: [vue-templates-ban-deprecated-v-is-P1.js](rules/general/vue-templates-ban-deprecated-v-is-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-v-is-P1.js`

**Description:** Rejects the removed v-is directive. Use an explicit component/dynamic component in SFCs, or the supported vue: prefixed is form when in-DOM parsing requires it.

**Before**
```vue
<div v-is="currentView" />
```

**After**
```vue
<component :is="currentView" />
```

### 026. vue/no-deprecated-v-on-native-modifier

**Implementation:** Written: [vue-templates-ban-deprecated-native-event-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-native-event-modifiers-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-native-event-modifiers-P1.js`

**Description:** Rejects the removed .native event modifier. Vue 3 routes undeclared listeners through fallthrough attributes; removing .native requires reviewing the child emits declaration, root elements, and inheritAttrs to preserve DOM-listener behavior.

**Before**
```vue
<Child @click.native="select" />
```

**After**
```vue
<Child @click="select" />
```

### 027. vue/no-deprecated-v-on-number-modifiers

**Implementation:** Written: [vue-templates-ban-deprecated-numeric-key-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-numeric-key-modifiers-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-deprecated-numeric-key-modifiers-P1.js`

**Description:** Rejects numeric key-code modifiers on v-on. Use supported key names such as enter; custom aliases require an explicit modern key-handling design.

**Before**
```vue
<input @keyup.13="submit" />
```

**After**
```vue
<input @keyup.enter="submit" />
```

### 028. vue/no-deprecated-vue-config-keycodes

**Implementation:** Written: [vue-scripts-ban-deprecated-key-code-configuration-P1.js](rules/general/vue-scripts-ban-deprecated-key-code-configuration-P1.js).

**Decision:** Approved under the blanket deprecated-rule instruction. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-deprecated-key-code-configuration-P1.js`

**Description:** Rejects Vue.config.keyCodes customization removed in Vue 3. Remove the mapping and replace every dependent numeric/custom alias with a key name or an explicit event.key condition.

**Before**
```javascript
import Vue from 'vue'
Vue.config.keyCodes.confirm = 13
// Template: <input @keyup.confirm="submit" />
```

**After**
```javascript
// No keyCodes configuration.
// Template: <input @keyup.enter="submit" />
```

### 029. vue/no-dupe-keys

**Implementation:** Written: [vue-scripts-ban-duplicate-component-member-names-P1.js](rules/general/vue-scripts-ban-duplicate-component-member-names-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-duplicate-component-member-names-P1.js`

**Description:** Rejects duplicate names across recognized component props, data, computed, and methods groups, where the public instance namespace collides; also considers supported setup/model declarations. No extra groups are configured. It does not globally ban repeated object keys in unrelated objects. Rename/consolidate the conflicting contract and update references manually.

**Before**
```javascript
export default {
  props: { label: String },
  data() { return { label: 'Local' } },
}
```

**After**
```javascript
export default {
  props: { label: String },
  data() { return { localLabel: 'Local' } },
}
```

### 030. vue/no-dupe-v-else-if

**Implementation:** Written: [vue-templates-ban-duplicate-branch-conditions-P1.js](rules/general/vue-templates-ban-duplicate-branch-conditions-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-duplicate-branch-conditions-P1.js`

**Description:** Rejects duplicate or provably covered conditions within a v-if/v-else-if chain, including supported logical-expression combinations. It does not ban v-else-if itself or perform arbitrary theorem proving. The example removes a branch that cannot run; any unique content requires manual reassignment.

**Before**
```vue
<p v-if="status === 'ready'">Ready</p>
<p v-else-if="status === 'ready'">Also ready</p>
<p v-else>Waiting</p>
```

**After**
```vue
<p v-if="status === 'ready'">Ready</p>
<p v-else>Waiting</p>
```

### 031. vue/no-duplicate-attributes

**Implementation:** Written: [vue-templates-ban-duplicate-attributes-P1.js](rules/general/vue-templates-ban-duplicate-attributes-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-duplicate-attributes-P1.js`

**Description:** Rejects duplicate attributes and duplicate equivalent bound-attribute names on one element. Defaults allow class with :class and style with :style. Separate event listeners with different modifiers are not duplicate ordinary attributes. Choose the intended value manually.

**Before**
```vue
<input type="text" type="email" />
```

**After**
```vue
<input type="email" />
```

### 032. vue/no-export-in-script-setup

**Implementation:** Written: [vue-scripts-ban-runtime-exports-in-setup-P1.js](rules/general/vue-scripts-ban-runtime-exports-in-setup-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-runtime-exports-in-setup-P1.js`

**Description:** Rejects runtime ES module exports inside <script setup>. Type-only exports are allowed by default. Move reusable exports into a normal module or, where appropriate, a separate normal script; defineExpose controls the component public instance and is not a module-export substitute.

**Before**
```vue
<script setup>
export const formatLabel = value => value.trim()
</script>
```

**After**
```vue
<!-- Component.vue -->
<script setup>
import { formatLabel } from './format-label.js'
</script>
<!-- format-label.js: export const formatLabel = value => value.trim() -->
```

### 033. vue/no-expose-after-await

**Implementation:** Written: [vue-scripts-require-expose-before-await-P2.js](rules/general/vue-scripts-require-expose-before-await-P2.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-expose-before-await-P2.js`

**Description:** Requires recognized defineExpose() in script setup and setup-context expose() calls to occur before an await in their setup execution scope. Nested functions are tracked separately. This is registration order, not a general ban on async components; moving calls may require moving dependent declarations.

**Before**
```vue
<script setup>
function focus() { /* focus the input */ }
await loadData()
defineExpose({ focus })
</script>
```

**After**
```vue
<script setup>
function focus() { /* focus the input */ }
defineExpose({ focus })
await loadData()
</script>
```

### 034. vue/no-lifecycle-after-await

**Implementation:** Written: [vue-scripts-require-lifecycle-registration-before-await-P2.js](rules/general/vue-scripts-require-lifecycle-registration-before-await-P2.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-lifecycle-registration-before-await-P2.js`

**Description:** Rejects recognized Composition API lifecycle registrations after await inside an ordinary setup() function. Calls supplying an explicit target instance are exempt. The installed rule targets setup functions, not a blanket ban on compiler-restored top-level script-setup awaits. Move registration before suspension while preserving dependent state.

**Before**
```javascript
import { onMounted } from 'vue'
export default {
  async setup() {
    await loadData()
    onMounted(connect)
  },
}
```

**After**
```javascript
import { onMounted } from 'vue'
export default {
  async setup() {
    onMounted(connect)
    await loadData()
  },
}
```

### 035. vue/no-mutating-props

**Implementation:** Written: [vue-props-ban-mutations-P1.js](rules/general/vue-props-ban-mutations-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-ban-mutations-P1.js`

**Description:** Rejects recognized writes to props, including assignments, increments/decrements, nested property changes, and mutating methods. Default shallowOnly is false, so nested mutation is included. Applies to supported Options API, script-setup, and template prop references. Emit a change or update owned state; do not silently clone/overwrite state in an autofix.

**Before**
```vue
<script setup>
const props = defineProps({ count: Number })
function increment() { props.count++ }
</script>
```

**After**
```vue
<script setup>
const props = defineProps({ count: Number })
const emit = defineEmits(['update:count'])
function increment() { emit('update:count', props.count + 1) }
</script>
```

### 036. vue/no-parsing-error

**Implementation:** Written: [vue-templates-ban-parsing-errors-P1.js](rules/general/vue-templates-ban-parsing-errors-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-parsing-errors-P1.js`

**Description:** Reports enabled recoverable HTML/template parser errors and expression parse errors. The preset uses the rule defaults, notably allowing Vue self-closing non-void tags. Duplicate-attribute parser diagnostics are enabled too, overlapping the dedicated duplicate-attribute rule. Irrecoverable parser errors already fail parsing. Repair malformed markup manually; this is not a custom template parser.

**Before**
```vue
<div id="first"class="card"></div>
```

**After**
```vue
<div id="first" class="card"></div>
```

### 037. vue/no-ref-as-operand

**Implementation:** Written: [vue-scripts-require-ref-value-access-P1.js](rules/general/vue-scripts-require-ref-value-access-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-ref-value-access-P1.js`

**Description:** Requires .value for recognized Vue refs in checked script operand contexts: if/switch tests, unary/update/binary expressions, assignment targets and compound operands, const-ref logical tests, ternary tests, ordinary template literals, certain property accesses, and recognized emitted payload arguments. Allows .value/.effect property access and unknown computed property names; tagged templates and normal Vue template auto-unwrapping differ. Uses initializer tracking and optional type information. It is broader than arithmetic-only checking, and is not a ban on refs. Manual review is needed for intentional ref forwarding or readonly values.

**Before**
```javascript
import { ref } from 'vue'
const count = ref(0)
count += 2
```

**After**
```javascript
import { ref } from 'vue'
const count = ref(0)
count.value += 2
```

### 038. vue/no-reserved-component-names

**Decision:** Rejected. Do not implement or add to approved.md.

**Proposed custom name:** `vue-scripts-ban-reserved-component-names-P1.js`

**Description:** Rejects recognized explicit component names and registrations colliding with reserved native HTML/SVG or related platform names. Default htmlElementCaseSensitive is false, so capitalized names such as Button also conflict. Optional bans on Vue 2/Vue 3 built-in component names are both false by default. It does not require an explicit name. Rename the component and references manually.

**Before**
```javascript
export default { name: 'Button' }
```

**After**
```javascript
export default { name: 'ActionButton' }
```

### 039. vue/no-reserved-keys

**Implementation:** Written: [vue-scripts-ban-reserved-instance-member-names-P1.js](rules/general/vue-scripts-ban-reserved-instance-member-names-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-reserved-instance-member-names-P1.js`

**Description:** Rejects component members that collide with Vue reserved instance keys across the built-in groups, including props. Also rejects underscore-prefixed data/asyncData fields that Vue does not proxy normally. No additional reserved names/groups are configured. This is distinct from reserved VNode prop names such as key/ref.

**Before**
```javascript
export default { data() { return { $el: null, _count: 0 } } }
```

**After**
```javascript
export default { data() { return { element: null, count: 0 } } }
```

### 040. vue/no-reserved-props

**Implementation:** Written: [vue-props-ban-reserved-vnode-names-P1.js](rules/general/vue-props-ban-reserved-vnode-names-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-ban-reserved-vnode-names-P1.js`

**Description:** Rejects prop declarations named key or ref under the preset's Vue 3 defaults. The broader Vue 2 reserved list is not selected. The installed rule does not additionally ban all onVnode lifecycle names. Rename the component contract and callers; Vue's own key/ref attributes remain valid.

**Before**
```javascript
defineProps({ key: String, ref: String })
```

**After**
```javascript
defineProps({ itemKey: String, elementRef: String })
```

### 041. vue/no-shared-component-data

**Decision:** Rejected as redundant with approved rule 008. Do not implement or add to approved.md.

**Proposed custom name:** `vue-scripts-require-per-instance-data-factories-P1.js`

**Description:** Requires reusable component data to be supplied by a function rather than a shared object. This overlaps no-deprecated-data-object-declaration in Vue 3 but remains a separate preset rule; preserve both entries for review rather than silently deduplicating the preset. It does not enforce deep fresh allocation through arbitrary helper calls.

**Before**
```javascript
export default { data: { selected: [] } }
```

**After**
```javascript
export default { data() { return { selected: [] } } }
```

### 042. vue/no-side-effects-in-computed-properties

**Implementation:** Written: [vue-scripts-ban-side-effects-in-computed-getters-P1.js](rules/general/vue-scripts-ban-side-effects-in-computed-getters-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-side-effects-in-computed-getters-P1.js`

**Description:** Rejects identifiable state mutations in recognized computed getters, including assignments to external/component state and mutating array methods. A getter should derive and return a value; setters are separate. The rule is static analysis, not proof that every called helper is pure. Copy arrays before sorting/reversing when that is the intended behavior.

**Before**
```javascript
import { computed } from 'vue'
const reversed = computed(() => items.value.reverse())
```

**After**
```javascript
import { computed } from 'vue'
const reversed = computed(() => [...items.value].reverse())
```

### 043. vue/no-template-key

**Implementation:** Written: [vue-templates-ban-keys-on-nonloop-templates-P1.js](rules/general/vue-templates-ban-keys-on-nonloop-templates-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-keys-on-nonloop-templates-P1.js`

**Description:** Rejects key/:key on template elements unless that template has v-for. This includes conditional templates in the installed implementation. It does not require keys on v-if branches. Move identity to an appropriate rendered element or remove the key after reviewing branch identity.

**Before**
```vue
<template v-if="visible" :key="item.id"><div>{{ item.name }}</div></template>
```

**After**
```vue
<template v-if="visible"><div :key="item.id">{{ item.name }}</div></template>
```

### 044. vue/no-textarea-mustache

**Implementation:** Written: [vue-templates-ban-textarea-interpolations-P1.js](rules/general/vue-templates-ban-textarea-interpolations-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-textarea-interpolations-P1.js`

**Description:** Rejects mustache interpolation as textarea content because it does not establish the textarea value binding. Use :value for one-way display or v-model for intended two-way editing; the example retains one-way behavior.

**Before**
```vue
<textarea>{{ message }}</textarea>
```

**After**
```vue
<textarea :value="message" />
```

### 045. vue/no-unused-components

**Implementation:** Written: [vue-scripts-ban-unused-component-registrations-P1.js](rules/general/vue-scripts-ban-unused-component-registrations-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-unused-component-registrations-P1.js`

**Description:** Reports locally registered components not used in the template. Native default ignoreWhenBindingPresent is true, avoiding reports when dynamic component bindings prevent reliable matching. This is primarily component registration analysis, not a replacement for general unused-import checking in script setup. Removing imports may remove side effects and requires review.

**Before**
```vue
<script>
import UserCard from './UserCard.vue'
export default { components: { UserCard } }
</script>
<template><p>Hello</p></template>
```

**After**
```vue
<script>
export default {}
</script>
<template><p>Hello</p></template>
```

### 046. vue/no-unused-vars

**Implementation:** Written: [vue-templates-ban-unused-local-bindings-P1.js](rules/general/vue-templates-ban-unused-local-bindings-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-unused-local-bindings-P1.js`

**Description:** Reports unused v-for and slot-scope bindings. An earlier positional loop argument may remain when a later argument is used; destructuring receives its own handling, and use as a component tag counts. No underscore ignorePattern is configured, so an underscore prefix alone is not an exemption.

**Before**
```vue
<ul><li v-for="(item, index) in items" :key="item.id">{{ item.name }}</li></ul>
```

**After**
```vue
<ul><li v-for="item in items" :key="item.id">{{ item.name }}</li></ul>
```

### 047. vue/no-use-computed-property-like-method

**Implementation:** Written: [vue-scripts-ban-calling-nonfunction-computed-properties-P1.js](rules/general/vue-scripts-ban-calling-nonfunction-computed-properties-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-ban-calling-nonfunction-computed-properties-P1.js`

**Description:** Rejects calling recognized computed properties as methods in scripts/templates when their value is not a function. Computed getters returning functions are supported where statically identifiable. Accessing a value and invoking a function-valued computed are different operations.

**Before**
```vue
<script>
export default { computed: { total() { return 2 } } }
</script>
<template><span>{{ total() }}</span></template>
```

**After**
```vue
<script>
export default { computed: { total() { return 2 } } }
</script>
<template><span>{{ total }}</span></template>
```

### 048. vue/no-use-v-if-with-v-for

**Implementation:** Written: [vue-templates-ban-v-if-with-v-for-P1.js](rules/general/vue-templates-ban-v-if-with-v-for-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-v-if-with-v-for-P1.js`

**Description:** Rejects v-if and v-for on the same element. Default allowUsingIterationVar is false. Filter the iterable when the condition concerns an item, or move a whole-list condition to a wrapper. It does not ban v-else or v-else-if by itself.

**Before**
```vue
<ul><li v-for="item in items" v-if="item.active" :key="item.id">{{ item.name }}</li></ul>
```

**After**
```vue
<!-- activeItems is computed from items.filter(item => item.active). -->
<ul><li v-for="item in activeItems" :key="item.id">{{ item.name }}</li></ul>
```

### 049. vue/no-useless-template-attributes

**Implementation:** Written: [vue-templates-ban-useless-fragment-attributes-P1.js](rules/general/vue-templates-ban-useless-fragment-attributes-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-ban-useless-fragment-attributes-P1.js`

**Description:** Rejects ineffective attributes/directives on structural template fragments (v-if/v-else/v-else-if/v-for/v-slot and supported legacy slot forms). Structural/slot attributes and key are retained; ordinary attributes, event handlers, and other directives are rejected because the fragment has no rendered element. Top-level SFC blocks are not the target.

**Before**
```vue
<template v-if="visible" class="panel"><div>Content</div></template>
```

**After**
```vue
<template v-if="visible"><div class="panel">Content</div></template>
```

### 050. vue/no-v-for-template-key-on-child

**Implementation:** Written: [vue-templates-require-loop-template-keys-on-owner-P1.js](rules/general/vue-templates-require-loop-template-keys-on-owner-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-loop-template-keys-on-owner-P1.js`

**Description:** Rejects a loop-identity key on a child of <template v-for>; put the loop key on the template that owns v-for in Vue 3. The native rule recognizes loop-reference usage and structural child exceptions; it is not a blanket ban on every descendant key with an independent purpose.

**Before**
```vue
<template v-for="item in items">
  <div :key="item.id">{{ item.name }}</div>
</template>
```

**After**
```vue
<template v-for="item in items" :key="item.id">
  <div>{{ item.name }}</div>
</template>
```

### 051. vue/no-v-text-v-html-on-component

**Implementation:** Written: [vue-templates-ban-v-text-on-components-P1.js](rules/general/vue-templates-ban-v-text-on-components-P1.js). Written: [vue-templates-ban-v-html-on-components-P1.js](rules/general/vue-templates-ban-v-html-on-components-P1.js).

**Review note:** User requested two separate custom rules. Both 051a and 051b approved as component-only bans. Item 051 is complete; specifications saved in approved.md. The native-source queue remains 118 items.

**051a approved custom name:** `vue-templates-ban-v-text-on-components-P1.js`

**051a behavior:** Ban v-text on custom components only. Native elements remain allowed. Use supported slots/props on components. Adopt native defaults allow=[] and ignoreElementNamespaces=false. Manual correction.

**051b approved custom name:** `vue-templates-ban-v-html-on-components-P1.js`

**Description:** Rejects v-text/v-html on custom components because replacing DOM content can break the component children. The default has no allowed component names. Pass content through the component's supported slot or prop API; this does not independently ban native-element v-html.

**Before**
```vue
<Card v-text="message" />
```

**After**
```vue
<Card>{{ message }}</Card>
```

**051b Before**
```vue
<Card v-html="markup" />
```

**051b After — assuming Card supports a default slot**
```vue
<Card><div v-html="markup" /></Card>
```

051a covers v-text on custom components only using native defaults (`allow: []`, `ignoreElementNamespaces: false`). 051b covers only v-html on components using native defaults (`allow: []`, `ignoreElementNamespaces: false`). Both require manual correction. The v-html example preserves HTML rendering on a native element; it does not authorize unsafe HTML or override a separately approved v-html ban.

### 052. vue/no-watch-after-await

**Implementation:** Written: [vue-scripts-require-watcher-registration-before-await-P2.js](rules/general/vue-scripts-require-watcher-registration-before-await-P2.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-watcher-registration-before-await-P2.js`

**Description:** Rejects recognized watch/watchEffect registrations after await in ordinary setup() functions when the returned stop handle is discarded. Preserves calls whose handles are captured/passed/stored for possible manual cleanup. This is not a blanket top-level script-setup await ban; nested callback timing is a separate concern.

**Before**
```javascript
import { watch } from 'vue'
export default {
  async setup() {
    await loadData()
    watch(source, handleChange)
  },
}
```

**After**
```javascript
import { watch } from 'vue'
export default {
  async setup() {
    watch(source, handleChange)
    await loadData()
  },
}
```

### 053. vue/prefer-import-from-vue

**Implementation:** Written: [vue-scripts-require-public-vue-imports-P1.js](rules/general/vue-scripts-require-public-vue-imports-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-public-vue-imports-P1.js`

**Description:** Requires Vue public APIs to be imported from vue rather than internal @vue packages such as @vue/reactivity and @vue/runtime-core. The source uses supported internal-package/export knowledge; this is not an instruction to invent public equivalents for internal-only helpers. Preserve imported/local aliases.

**Before**
```javascript
import { ref, computed } from '@vue/reactivity'
```

**After**
```javascript
import { ref, computed } from 'vue'
```

### 054. vue/require-component-is

**Implementation:** Written: [vue-templates-require-component-is-targets-P1.js](rules/general/vue-templates-require-component-is-targets-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-component-is-targets-P1.js`

**Description:** Requires v-bind:is (or :is) on <component> placeholders. The installed native rule does not accept a plain static is attribute. It checks directive presence, not whether the expression resolves to a registered component. Choose the intended component manually.

**Before**
```vue
<component />
```

**After**
```vue
<component :is="currentView" />
```

### 055. vue/require-prop-type-constructor

**Implementation:** Written: [vue-props-require-runtime-type-constructors-P1.js](rules/general/vue-props-require-runtime-type-constructors-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-require-runtime-type-constructors-P1.js`

**Description:** Requires runtime prop type declarations to use constructors (String, Number, Boolean, Array, Object, or custom constructors) rather than string literals or other invalid expressions. Supports constructor arrays. It does not require runtime declarations instead of valid TypeScript type-based props.

**Before**
```javascript
defineProps({ label: { type: 'String' } })
```

**After**
```javascript
defineProps({ label: { type: String } })
```

### 056. vue/require-render-return

**Implementation:** Written: [vue-scripts-require-render-function-returns-P1.js](rules/general/vue-scripts-require-render-function-returns-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-render-function-returns-P1.js`

**Description:** Requires recognized component render functions to return a result rather than fall through or use a bare return on a reachable path. Expression-bodied arrows already return. This concerns explicit render functions, not SFC template presence.

**Before**
```javascript
import { h } from 'vue'
export default { render() { h('div', 'Hello') } }
```

**After**
```javascript
import { h } from 'vue'
export default { render() { return h('div', 'Hello') } }
```

### 057. vue/require-slots-as-functions

**Implementation:** Written: [vue-scripts-require-slot-function-invocation-P1.js](rules/general/vue-scripts-require-slot-function-invocation-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-slot-function-invocation-P1.js`

**Description:** Requires recognized Vue 3 slot values to be invoked to obtain their VNodes rather than treated as the old slot arrays. Preserves function use and existence checks handled by the source. Review slot props and render timing; do not indiscriminately call every slot whenever it is referenced.

**Before**
```javascript
const count = this.$slots.default.length
```

**After**
```javascript
const count = this.$slots.default().length
```

### 058. vue/require-toggle-inside-transition

**Implementation:** Written: [vue-templates-require-transition-triggers-P1.js](rules/general/vue-templates-require-transition-triggers-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-transition-triggers-P1.js`

**Description:** Requires supported native Transition content to have a toggle/identity trigger such as v-if, v-show, or a bound key. An enabled appear prop permits initial appearance; component children and slot outlets are exempt because their rendering may change internally. It does not invent an animation or require toggles everywhere.

**Before**
```vue
<Transition><div>Panel</div></Transition>
```

**After**
```vue
<Transition><div v-if="visible">Panel</div></Transition>
```

### 059. vue/require-v-for-key

**Implementation:** Written: [vue-templates-require-loop-keys-P1.js](rules/general/vue-templates-require-loop-keys-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-loop-keys-P1.js`

**Description:** Requires keys on v-for elements so Vue can track identity; component-loop validation is also covered by valid-v-for. Template loops put their key on the template in Vue 3, with slot-related native exceptions. The rule does not prove uniqueness or that an index is a stable application identity.

**Before**
```vue
<ul><li v-for="item in items">{{ item.name }}</li></ul>
```

**After**
```vue
<ul><li v-for="item in items" :key="item.id">{{ item.name }}</li></ul>
```

### 060. vue/require-valid-default-prop

**Implementation:** Written: [vue-props-require-type-compatible-defaults-P1.js](rules/general/vue-props-require-type-compatible-defaults-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-require-type-compatible-defaults-P1.js`

**Description:** Checks statically identifiable default values and factory return types against prop types, including supported runtime props, withDefaults/destructuring defaults, and defineModel options. Mutable object/array defaults requiring isolation use factories; function-valued props are handled separately. Unknown values and nullable defaults are not all treated as errors. Pick a valid default manually.

**Before**
```javascript
defineProps({ items: { type: Array, default: [] }, count: { type: Number, default: '0' } })
```

**After**
```javascript
defineProps({ items: { type: Array, default: () => [] }, count: { type: Number, default: 0 } })
```

### 061. vue/return-in-computed-property

**Implementation:** Written: [vue-scripts-require-computed-getter-return-values-P1.js](rules/general/vue-scripts-require-computed-getter-return-values-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-computed-getter-return-values-P1.js`

**Description:** Requires a value to be returned on reachable computed-getter paths. Default treatUndefinedAsUnspecified is true, so bare returns are reported; the rule checks missing return expressions, not full semantic value types. Applies to recognized Options API and Composition API getters; setters are separate.

**Before**
```javascript
import { computed } from 'vue'
const title = computed(() => { state.title.trim() })
```

**After**
```javascript
import { computed } from 'vue'
const title = computed(() => { return state.title.trim() })
```

### 062. vue/return-in-emits-validator

**Implementation:** Written: [vue-scripts-require-emits-validator-return-values-P1.js](rules/general/vue-scripts-require-emits-validator-return-values-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-emits-validator-return-values-P1.js`

**Description:** Requires recognized runtime emits validators to contain a return expression that is not syntactically known to be falsy. Reports validators with no returned value or only known-falsy returns, such as false. It does not check every control-flow path, prove Boolean types, or replace a TypeScript event contract with runtime validation.

**Before**
```javascript
defineEmits({ save(payload) { typeof payload === 'string' } })
```

**After**
```javascript
defineEmits({ save(payload) { return typeof payload === 'string' } })
```

### 063. vue/use-v-on-exact

**Implementation:** Written: [vue-templates-require-exact-for-overlapping-event-listeners-P1.js](rules/general/vue-templates-require-exact-for-overlapping-event-listeners-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Review note:** Separate user addition A001, `vue-click-handlers-require-modifiers-P1.js`, is approved and saved in approved.md. It bans modifier-free click listeners on native elements and components. Item 063 is now approved separately; A001 does not replace overlapping-listener detection.

**Proposed custom name:** `vue-templates-require-exact-for-overlapping-event-listeners-P1.js`

**Description:** Requests .exact where same-event listeners on an element have overlapping system-key modifier combinations, so a less-specific handler does not fire alongside a more-specific one. It does not require .exact on every click and does not ban bare @click by itself. The installed rule ignores custom-component listeners unless marked .native and preserves supported global-only keyboard stop handlers.

**Before**
```vue
<button @click="select" @click.ctrl="toggleSelection">Select</button>
```

**After**
```vue
<button @click.exact="select" @click.ctrl="toggleSelection">Select</button>
```

### 064. vue/valid-attribute-name

**Implementation:** Written: [vue-templates-require-valid-attribute-names-P1.js](rules/general/vue-templates-require-valid-attribute-names-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-attribute-names-P1.js`

**Description:** Validates XML name syntax for static attribute names and statically named v-bind arguments on native elements. Custom components are exempt. Dynamic attribute names cannot be fully checked statically. This does not decide whether a syntactically valid attribute is meaningful for a given element.

**Before**
```vue
<div 0id="panel" />
```

**After**
```vue
<div id="panel" />
```

### 065. vue/valid-define-emits

**Implementation:** Written: [vue-scripts-require-valid-define-emits-P1.js](rules/general/vue-scripts-require-valid-define-emits-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-valid-define-emits-P1.js`

**Description:** Checks defineEmits in script setup: no simultaneous type argument and runtime contract, no multiple macro calls, no references to setup-local runtime bindings in hoisted runtime arguments, and no conflicting emits declaration in a separate default export. A contract must exist, but argumentless defineEmits is accepted when the separate component options already supply it. Imports, module-scope bindings, argument-local bindings, and type references have native exemptions. It does not require type-based syntax exclusively.

**Before**
```vue
<script setup lang="ts">
const emit = defineEmits<{ save: [] }>(['save'])
</script>
```

**After**
```vue
<script setup lang="ts">
const emit = defineEmits<{ save: [] }>()
</script>
```

### 066. vue/valid-define-options

**Implementation:** Written: [vue-scripts-require-valid-define-options-P1.js](rules/general/vue-scripts-require-valid-define-options-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-valid-define-options-P1.js`

**Description:** Checks defineOptions in script setup: one call at most, a runtime argument, no type arguments, no dedicated macro options props/emits/expose/slots, and no unsupported setup-local runtime references. Imports, module/argument-local bindings, type references, and directly declared literal const values have native exemptions. An empty object is valid; no explicit component name is required by this rule.

**Before**
```vue
<script setup>
defineOptions({ name: 'UserCard', props: { label: String } })
</script>
```

**After**
```vue
<script setup>
defineOptions({ name: 'UserCard' })
defineProps({ label: String })
</script>
```

### 067. vue/valid-define-props

**Implementation:** Written: [vue-props-require-valid-define-props-P1.js](rules/general/vue-props-require-valid-define-props-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-props-require-valid-define-props-P1.js`

**Description:** Checks defineProps in script setup: no mixed runtime/type declarations, repeated calls, setup-local runtime dependencies in hoisted arguments, or conflicting props contract in a separate default export. A declaration must exist; an argumentless macro can use props declared in separate component options. Imports, module/argument-local bindings, and type references are exempt from setup-dependency reporting. It does not ban withDefaults or mandate inline interfaces.

**Before**
```vue
<script setup lang="ts">
const props = defineProps<{ label: string }>({ label: String })
</script>
```

**After**
```vue
<script setup lang="ts">
const props = defineProps<{ label: string }>()
</script>
```

### 068. vue/valid-next-tick

**Implementation:** Written: [vue-scripts-require-valid-next-tick-usage-P1.js](rules/general/vue-scripts-require-valid-next-tick-usage-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-valid-next-tick-usage-P1.js`

**Description:** Checks recognized nextTick/$nextTick usage: call the function; use zero arguments with a consumed promise or one callback argument; do not both await/consume the promise and provide a callback; do not pass extra arguments. Returned/chained promises are supported. Passing/storing the function itself is allowed in recognized contexts. Unlike the old custom rule, native behavior allows callbacks.

**Before**
```javascript
import { nextTick } from 'vue'
async function focusAfterRender() {
  await nextTick
  focusInput()
}
```

**After**
```javascript
import { nextTick } from 'vue'
async function focusAfterRender() {
  await nextTick()
  focusInput()
}
```

### 069. vue/valid-template-root

**Implementation:** Written: [vue-files-require-valid-template-root-content-P1.js](rules/general/vue-files-require-valid-template-root-content-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-files-require-valid-template-root-content-P1.js`

**Description:** Requires nonempty inline template content and forbids inline content together with template src. Vue 3 fragments with multiple root children are allowed; this is not a single-root requirement. It does not require adding a template block to every file. External-source choice is manual.

**Before**
```vue
<template src="./view.html"><div>Inline content</div></template>
```

**After**
```vue
<template src="./view.html"></template>
```

### 070. vue/valid-v-bind

**Implementation:** Written: [vue-templates-require-valid-v-bind-P1.js](rules/general/vue-templates-require-valid-v-bind-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-bind-P1.js`

**Description:** Requires a value for v-bind and permits only prop, camel, sync, and attr modifiers in the installed implementation. Vue 3.4 same-name shorthand is represented by the parser as a binding expression. The separate no-deprecated-v-bind-sync rule bans sync in this preset; this validity rule does not itself reject combining prop and attr. Dynamic argument parse errors belong to the parser. It does not force shorthand syntax.

**Before**
```vue
<div v-bind:id="" />
```

**After**
```vue
<div v-bind:id="elementId" />
```

### 071. vue/valid-v-cloak

**Implementation:** Written: [vue-templates-require-valid-v-cloak-P1.js](rules/general/vue-templates-require-valid-v-cloak-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-cloak-P1.js`

**Description:** Requires v-cloak without arguments, modifiers, or a value. This validates the directive if present; it does not require v-cloak in compiled SFCs.

**Before**
```vue
<div v-cloak="ready">{{ message }}</div>
```

**After**
```vue
<div v-cloak>{{ message }}</div>
```

### 072. vue/valid-v-else-if

**Decision:** Rejected; redundant with the user’s blanket v-else-if ban. Do not implement or add to approved.md.

**Proposed custom name:** `vue-templates-require-valid-v-else-if-P1.js`

**Description:** Validates v-else-if: a condition is required; arguments/modifiers are forbidden; a preceding adjacent v-if/v-else-if branch is required; incompatible branch directives cannot share the element. Whitespace/comments between branches are handled by Vue sibling traversal. Native behavior allows else-if chains; a total ban would be a user-approved extension.

**Before**
```vue
<p v-if="state === 'ready'">Ready</p>
<p v-else-if>Loading</p>
```

**After**
```vue
<p v-if="state === 'ready'">Ready</p>
<p v-else-if="state === 'loading'">Loading</p>
```

### 073. vue/valid-v-else

**Implementation:** Written: [vue-templates-require-valid-v-else-P1.js](rules/general/vue-templates-require-valid-v-else-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-else-P1.js`

**Description:** Validates v-else: no argument, modifier, or value; an adjacent preceding v-if/v-else-if branch; no conflicting branch directive on the same element. It does not require an else branch or force unrelated conditions into a chain.

**Before**
```vue
<p v-if="ready">Ready</p>
<p v-else="!ready">Waiting</p>
```

**After**
```vue
<p v-if="ready">Ready</p>
<p v-else>Waiting</p>
```

### 074. vue/valid-v-for

**Implementation:** Written: [vue-templates-require-valid-v-for-P1.js](rules/general/vue-templates-require-valid-v-for-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-for-P1.js`

**Description:** Validates loop expression syntax, aliases, and absence of directive arguments/modifiers. Both in and of are parsed; this rule does not choose the delimiter. Empty aliases are disallowed by default. Custom-component iterations need a bound key, and checked loop keys must reference an alias of that loop. Alias dependency does not prove unique/stable keys.

**Before**
```vue
<UserCard v-for="item in items" :key="fixedKey" :item="item" />
```

**After**
```vue
<UserCard v-for="item in items" :key="item.id" :item="item" />
```

### 075. vue/valid-v-html

**Implementation:** Written: [vue-templates-require-valid-v-html-P1.js](rules/general/vue-templates-require-valid-v-html-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-html-P1.js`

**Description:** Requires an expression for v-html and forbids arguments/modifiers. It validates syntax only: it does not sanitize HTML or override the separate no-v-html recommendation.

**Before**
```vue
<div v-html />
```

**After**
```vue
<div v-html="trustedHtml" />
```

### 076. vue/valid-v-if

**Implementation:** Written: [vue-templates-require-valid-v-if-P1.js](rules/general/vue-templates-require-valid-v-if-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-if-P1.js`

**Description:** Requires a v-if condition, disallows arguments/modifiers, and rejects incompatible branch directives on the same element. Expression parsing is handled separately; it does not require an else or prove conditions meaningful.

**Before**
```vue
<div v-if>Content</div>
```

**After**
```vue
<div v-if="visible">Content</div>
```

### 077. vue/valid-v-is

**Decision:** Rejected as redundant with approved rule 025’s complete v-is ban; user said “go” to the recommendation to reject. Do not implement or add to approved.md.

**Proposed custom name:** `vue-templates-require-valid-v-is-P1.js`

**Description:** Validates the legacy v-is directive: requires a value, disallows arguments/modifiers, and restricts it to native HTML elements rather than custom components. The preset ALSO bans v-is through no-deprecated-v-is. The after example only satisfies this syntax rule and still violates the deprecation rule.

**Before**
```vue
<div v-is />
```

**After**
```vue
<div v-is="currentView" />
```

### 078. vue/valid-v-memo

**Implementation:** Written: [vue-templates-require-valid-v-memo-P1.js](rules/general/vue-templates-require-valid-v-memo-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-memo-P1.js`

**Description:** Requires a dependency expression for v-memo, with no argument/modifier, and rejects statically obvious non-array expressions. Unknown identifiers/calls are not proven to be arrays. A memo directive inside a v-for must be on the loop element; the installed visitor tracks the outermost active loop, so nested loops need particular care. It does not choose complete reactive dependencies for you.

**Before**
```vue
<div v-memo="true">{{ label }}</div>
```

**After**
```vue
<div v-memo="[label]">{{ label }}</div>
```

### 079. vue/valid-v-model

**Implementation:** Written: [vue-templates-require-valid-v-model-P1.js](rules/general/vue-templates-require-valid-v-model-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-model-P1.js`

**Description:** Requires a nonempty assignable model target; rejects optional chaining, potentially null optional-chain receivers, and direct writes to template iteration/local aliases. Native models are supported on input/select/textarea, excluding file inputs; native arguments are forbidden and modifiers are limited to lazy/number/trim. Components may use named models and custom modifiers. The rule does not prove writable runtime types or redesign ownership.

**Before**
```vue
<input v-model="user?.name" />
```

**After**
```vue
<input v-if="user" v-model="user.name" />
```

### 080. vue/valid-v-on

**Implementation:** Written: [vue-templates-require-valid-v-on-P1.js](rules/general/vue-templates-require-valid-v-on-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-on-P1.js`

**Description:** Requires a handler expression or a verb modifier such as stop/prevent, and validates modifier syntax and invalid keyword-only values. Native defaults permit handlerless @click.stop and @submit.prevent. Custom modifier options are empty. It does not enforce a single method, .exact everywhere, or ban inline statements; key-name modifiers must not be confused with unsupported names.

**Before**
```vue
<button @click>Save</button>
```

**After**
```vue
<button @click="save">Save</button>
```

### 081. vue/valid-v-once

**Implementation:** Written: [vue-templates-require-valid-v-once-P1.js](rules/general/vue-templates-require-valid-v-once-P1.js).

**Decision:** Approved with the user-requested require-valid naming. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-once-P1.js`

**Description:** Requires v-once without arguments, modifiers, or a value. It does not require v-once or decide which content should stop updating.

**Before**
```vue
<div v-once="true">{{ message }}</div>
```

**After**
```vue
<div v-once>{{ message }}</div>
```

### 082. vue/valid-v-pre

**Implementation:** Written: [vue-templates-require-valid-v-pre-P1.js](rules/general/vue-templates-require-valid-v-pre-P1.js).

**Decision:** Approved in the batch approval of 082–085. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-pre-P1.js`

**Description:** Requires v-pre without arguments, modifiers, or a value. v-pre intentionally skips template compilation within its content; removing or adding it has semantic effects outside this syntax check.

**Before**
```vue
<div v-pre="true">{{ literalText }}</div>
```

**After**
```vue
<div v-pre>{{ literalText }}</div>
```

### 083. vue/valid-v-show

**Implementation:** Written: [vue-templates-require-valid-v-show-P1.js](rules/general/vue-templates-require-valid-v-show-P1.js).

**Decision:** Approved in the batch approval of 082–085. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-show-P1.js`

**Description:** Requires a v-show expression, forbids arguments/modifiers, and rejects use on template elements. This validates syntax; it does not decide between v-show and v-if or make fragment templates renderable.

**Before**
```vue
<div v-show>Content</div>
```

**After**
```vue
<div v-show="visible">Content</div>
```

### 084. vue/valid-v-slot

**Implementation:** Written: [vue-templates-require-valid-v-slot-P1.js](rules/general/vue-templates-require-valid-v-slot-P1.js).

**Decision:** Approved in the batch approval of 082–085. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-slot-P1.js`

**Description:** Validates slot ownership and placement: slots belong to components; named/dynamic slots use child templates; a component default slot moves to a template when sibling slots exist. Rejects multiple slot directives, conflicting duplicate slot definitions, looped slot names independent of their own aliases, names using their own slot parameters, and unsupported modifiers (allowModifiers defaults false). Component-level default slots require a binding value; template slots may omit it. Conditional sibling definitions receive native grouping rather than a blanket duplicate-name ban.

**Before**
```vue
<Card #header="slotProps"><h2>{{ slotProps.title }}</h2></Card>
```

**After**
```vue
<Card>
  <template #header="slotProps"><h2>{{ slotProps.title }}</h2></template>
</Card>
```

### 085. vue/valid-v-text

**Implementation:** Written: [vue-templates-require-valid-v-text-P1.js](rules/general/vue-templates-require-valid-v-text-P1.js).

**Decision:** Approved in the batch approval of 082–085. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-valid-v-text-P1.js`

**Description:** Requires a v-text expression and forbids arguments/modifiers. It does not ban v-text outright or permit overwritten children; those are separate policies.

**Before**
```vue
<span v-text />
```

**After**
```vue
<span v-text="message" />
```

### 086. vue/attribute-hyphenation

**Implementation:** Written: [vue-templates-require-kebab-case-component-attributes-P1.js](rules/general/vue-templates-require-kebab-case-component-attributes-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-kebab-case-component-attributes-P1.js`

**Description:** Requires hyphenated attribute names on custom components and slot outlets, including statically named v-bind/v-model arguments. Default is always; data-/aria-, slot-scope, and known case-sensitive SVG attributes are exempt. Dynamic names are not renamed. Native HTML attribute casing is not the main target.

**Before**
```vue
<UserCard :firstName="name" />
```

**After**
```vue
<UserCard :first-name="name" />
```

### 087. vue/component-definition-name-casing

**Implementation:** Written: [vue-scripts-require-pascal-case-component-names-P1.js](rules/general/vue-scripts-require-pascal-case-component-names-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-scripts-require-pascal-case-component-names-P1.js`

**Description:** Requires PascalCase for recognized explicit component definition/registration names by default. It does not require a name option, rename all filenames, or enforce template tag casing. Public registration names and callers require review when renamed.

**Before**
```javascript
export default { name: 'user-card' }
```

**After**
```javascript
export default { name: 'UserCard' }
```

### 088. vue/first-attribute-linebreak

**Decision:** Rejected. Do not implement or add to approved.md.

**Proposed custom name:** `vue-templates-require-first-multiline-attribute-below-tag-P3.js`

**Description:** When an attribute list spans multiple lines, requires the first attribute below the tag name (multiline: below). Single-line attribute lists are ignored by default. This does not set the maximum attributes per line or closing-marker placement; those have separate rules.

**Before**
```vue
<UserCard name="Ada"
  role="admin"
/>
```

**After**
```vue
<UserCard
  name="Ada"
  role="admin"
/>
```

### 089. vue/html-closing-bracket-newline

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). Conflicts with active html-opening-tags-require-inline-closing-markers-P3.js, which keeps the marker on the final attribute line even for multiline tags. The approved new rule requires a separate marker line.

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `html-opening-tags-require-closing-marker-line-breaks-P3.js`

**Description:** Requires no line break before > or /> when preceding tag content is single-line, and one line break when it is multiline. Uses document visitors, so recognized top-level SFC tags can be included as well as template tags; closing tags are visited too. No separate self-closing override is configured. This conflicts with an always-inline closing-marker policy.

**Before**
```vue
<UserCard
  name="Ada"
  role="admin" />
```

**After**
```vue
<UserCard
  name="Ada"
  role="admin"
/>
```

### 090. vue/html-closing-bracket-spacing

**Implementation:** Written: [html-elements-require-closing-marker-spacing-P3.js](rules/general/html-elements-require-closing-marker-spacing-P3.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `html-elements-require-closing-marker-spacing-P3.js`

**Description:** Default spacing: no space before ordinary opening-tag >, no space before closing-tag >, and a space before />. Checks same-line token gaps via document visitors; newline placement is separate. It does not require converting paired tags to self-closing tags.

**Before**
```vue
<div >Hello</div >
<UserCard/>
```

**After**
```vue
<div>Hello</div>
<UserCard />
```

### 091. vue/html-end-tags

**Implementation:** Written: [html-elements-require-closing-tags-P1.js](rules/general/html-elements-require-closing-tags-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `html-elements-require-closing-tags-P1.js`

**Description:** Requires missing end tags for non-void, non-self-closing template elements, including cases where HTML would otherwise infer an end tag. Void elements such as input/br do not need closing tags; Vue self-closing components are valid. Fixes must respect the parser's inferred element boundary.

**Before**
```vue
<ul><li>One</ul>
```

**After**
```vue
<ul><li>One</li></ul>
```

### 092. vue/html-indent

**Implementation:** Written: [vue-templates-require-four-space-indentation-P3.js](rules/general/vue-templates-require-four-space-indentation-P3.js).

**Decision:** Approved with four-space indentation instead of native two-space default. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `vue-templates-require-four-space-indentation-P3.js`

**Description:** Enforces template indentation with the user-selected width of four spaces, baseIndent 1, attribute indent 1, closingBracket indent 0, and alignAttributesVertically true. Covers nested template syntax and supported expression indentation. It does not format script or CSS indentation; four spaces is an explicit override of the native two-space default.

**Before**
```vue
<template>
<div>
<span>Hello</span>
</div>
</template>
```

**After**
```vue
<template>
    <div>
        <span>Hello</span>
    </div>
</template>
```

### 093. vue/html-quotes

**Implementation:** Written: [html-elements-require-double-quoted-attribute-values-P1.js](rules/general/html-elements-require-double-quoted-attribute-values-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `html-elements-require-double-quoted-attribute-values-P1.js`

**Description:** Requires double-quoted HTML attribute values by default, with avoidEscape false. It concerns attribute delimiters, not JavaScript string literals inside bindings. Values/entities must be preserved when changing delimiters; attributes without a value remain valid.

**Before**
```vue
<UserCard label='Ada' />
```

**After**
```vue
<UserCard label="Ada" />
```

### 094. vue/html-self-closing

**Implementation:** Written: [html-elements-require-native-self-closing-style-P1.js](rules/general/html-elements-require-native-self-closing-style-P1.js).

**Decision:** Approved. Specification saved in approved.md. Implementation status is recorded above.

**Proposed custom name:** `html-elements-require-native-self-closing-style-P1.js`

**Description:** Default: empty ordinary HTML elements, Vue components, SVG, and MathML elements self-close; HTML void elements do not use />. Whitespace-only content counts as empty, comments do not. Nonempty elements keep paired tags. This is Vue-template syntax, not a recommendation for self-closing non-void tags in plain browser HTML.

**Before**
```vue
<div></div>
<UserCard></UserCard>
<input />
```

**After**
```vue
<div />
<UserCard />
<input>
```

### 095. vue/max-attributes-per-line

**Decision:** Rejected. Do not implement or add to approved.md.

**Proposed custom name:** `vue-templates-require-one-attribute-per-line-P3.js`

**Description:** Defaults to at most one attribute per line for both single-line and multiline opening tags. Boolean attributes and directives count too. This is not an attribute-order rule and can conflict with component-specific compact layouts.

**Before**
```vue
<UserCard name="Ada" role="admin" />
```

**After**
```vue
<UserCard
  name="Ada"
  role="admin"
/>
```

### 096. vue/multiline-html-element-content-newline

**Decision:** Deferred; revised content-only multiline policy and UI compatibility notes recorded in `/Users/christopher/Projects/workspace/TODO.md`. Original native proposal below is not the finalized specification.

**Proposed custom name:** `vue-templates-require-multiline-element-content-line-breaks-P3.js`

**Description:** Requires exactly one line break after the opening tag and before the closing tag of a checked multiline element. Defaults ignore empty elements, pre, textarea, router-link, nuxt-link, and native inline non-void elements; allowEmptyLines is false. Ignored-element subtrees preserve whitespace-sensitive content. It does not invent content or format every multiline span.

**Before**
```vue
<div
  class="panel">Hello</div>
```

**After**
```vue
<div
  class="panel"
>
  Hello
</div>
```

### 097. vue/mustache-interpolation-spacing

**Implementation:** Written: [vue-templates-require-mustache-spacing-P3.js](rules/general/vue-templates-require-mustache-spacing-P3.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-require-mustache-spacing-P3.js`

**Description:** Requires spacing inside interpolation braces by default: {{ value }} rather than {{value}}. Existing line breaks are handled without collapsing multiline expressions. It does not format internal operators or modify literal text.

**Before**
```vue
<span>{{name}}</span>
```

**After**
```vue
<span>{{ name }}</span>
```

### 098. vue/no-multi-spaces

**Implementation:** Written: [vue-templates-ban-repeated-token-spacing-P3.js](rules/general/vue-templates-ban-repeated-token-spacing-P3.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-ban-repeated-token-spacing-P3.js`

**Description:** Rejects unnecessary consecutive spaces in the template token gaps checked by the rule, including attribute separation and supported expression gaps. Also covers top-level SFC opening and closing tags, but not script/style bodies. Preserves indentation, literal/rendered text, and line-break boundaries. Default ignoreProperties and ignoreEOLComments are false. It is not a global whitespace replacement.

**Before**
```vue
<UserCard  name="Ada"  role="admin" />
```

**After**
```vue
<UserCard name="Ada" role="admin" />
```

### 099. vue/no-spaces-around-equal-signs-in-attribute

**Implementation:** Written: [html-elements-ban-spaces-around-attribute-equals-P3.js](rules/general/html-elements-ban-spaces-around-attribute-equals-P3.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `html-elements-ban-spaces-around-attribute-equals-P3.js`

**Description:** Removes spaces around the equals sign separating an attribute/directive name from its value. Preserve the contents of the value; JavaScript equality operators inside expressions are unrelated.

**Before**
```vue
<input type = "text" :value = "name" />
```

**After**
```vue
<input type="text" :value="name" />
```

### 100. vue/no-template-shadow

**Implementation:** Written: [vue-templates-ban-shadowed-bindings-P1.js](rules/general/vue-templates-ban-shadowed-bindings-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-ban-shadowed-bindings-P1.js`

**Description:** Rejects template-local v-for/slot declarations that shadow an outer template binding or recognized component/script binding. No allow-list names are configured. Rename the inner binding and its resolved references rather than changing unrelated text.

**Before**
```vue
<div v-for="item in items" :key="item.id">
  <List v-slot="{ item }">{{ item.name }}</List>
</div>
```

**After**
```vue
<div v-for="item in items" :key="item.id">
  <List v-slot="{ item: slotItem }">{{ slotItem.name }}</List>
</div>
```

### 101. vue/one-component-per-file

**Implementation:** Written: [vue-files-ban-multiple-component-definitions-P1.js](rules/general/vue-files-ban-multiple-component-definitions-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-files-ban-multiple-component-definitions-P1.js`

**Description:** Reports more than one recognized component definition in a Vue SFC file. A normal script plus script setup contributing to one component is not automatically two components. It relies on known component-definition syntax; it does not count every object or imported component as a definition. Move genuinely separate components to separate files.

**Before**
```vue
<script>
import { defineComponent } from 'vue'
const ChildCard = defineComponent({ name: 'ChildCard' })
export default defineComponent({ name: 'ParentCard', components: { ChildCard } })
</script>
```

**After**
```vue
<!-- ParentCard.vue -->
<script>
import { defineComponent } from 'vue'
import ChildCard from './ChildCard.vue'
export default defineComponent({ name: 'ParentCard', components: { ChildCard } })
</script>
<!-- ChildCard.vue contains the moved ChildCard definition. -->
```

### 102. vue/prop-name-casing

**Implementation:** Written: [vue-props-require-camel-case-names-P1.js](rules/general/vue-props-require-camel-case-names-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-props-require-camel-case-names-P1.js`

**Description:** Requires camelCase prop declaration names by default, including supported runtime and type-based declarations. No ignored prop patterns are configured. This does not require camelCase attributes in templates; attribute-hyphenation uses kebab-case at the call site.

**Before**
```javascript
defineProps({ 'first-name': String })
```

**After**
```javascript
defineProps({ firstName: String })
```

### 103. vue/require-default-prop

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). Conflicts with active vue-props-ban-with-defaults-P1.js and direct-defineProps initializer conventions when optional typed props require defaults. Resolve default declaration ownership before enabling.

**Decision:** Approved. Specification and intentional-undefined handling recorded in approved.md.

**Proposed custom name:** `vue-props-require-defaults-for-optional-nonboolean-props-P1.js`

**Description:** Requires defaults for recognizable optional non-Boolean props; required props and Boolean-only props are exempt. Runtime declarations and supported withDefaults/destructured typed props are checked. The installed rule skips plain type-only declarations without withDefaults or destructuring, and skips unknown default maps. It does not invent a suitable default.

**Before**
```javascript
defineProps({ label: String, disabled: Boolean })
```

**After**
```javascript
defineProps({ label: { type: String, default: '' }, disabled: Boolean })
```

### 104. vue/require-explicit-emits

**Implementation:** Written: [vue-scripts-require-declared-emitted-events-P1.js](rules/general/vue-scripts-require-declared-emitted-events-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-scripts-require-declared-emitted-events-P1.js`

**Description:** Requires statically recognized emitted event names to be declared in emits/defineEmits. Supports instance and recognized setup emit calls; dynamic names cannot always be resolved. Defaults do not allow an onX prop to substitute for an emits declaration and do not ignore mixins. Declaring an event changes listener fallthrough, so review the component contract.

**Before**
```javascript
export default { methods: { save() { this.$emit('saved') } } }
```

**After**
```javascript
export default {
  emits: ['saved'],
  methods: { save() { this.$emit('saved') } },
}
```

### 105. vue/require-prop-types

**Implementation:** Written: [vue-props-require-declared-types-P1.js](rules/general/vue-props-require-declared-types-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-props-require-declared-types-P1.js`

**Description:** Requires recognized prop type declarations or runtime validators rather than array-only names or empty runtime definitions. Also checks defineModel for a type argument or qualifying runtime options. Type-based defineProps declarations are skipped. Native accepts validator-only objects and some unresolved runtime expressions; it does not prove meaningful type safety or choose between inline and named TypeScript types.

**Before**
```javascript
defineProps(['label', 'count'])
```

**After**
```javascript
defineProps({ label: String, count: Number })
```

### 106. vue/singleline-html-element-content-newline

**Decision:** Rejected. User answered “no”. Forced expansion conflicts with allowing fully inline content and can fight UI single-liner formatting.

**Proposed custom name:** `vue-templates-require-singleline-element-content-line-breaks-P3.js`

**Description:** Requires opening/content/closing line breaks for checked elements that initially fit on one line. Defaults ignore elements without attributes, empty elements, pre, textarea, router-link, nuxt-link, and native inline non-void elements; externalIgnores is empty. Thus it does not expand every <span>Hello</span>. Example uses a non-ignored div with an attribute.

**Before**
```vue
<div class="panel">Hello</div>
```

**After**
```vue
<div class="panel">
  Hello
</div>
```

### 107. vue/v-bind-style

**Implementation:** Written: [vue-templates-require-v-bind-shorthand-P1.js](rules/general/vue-templates-require-v-bind-shorthand-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-require-v-bind-shorthand-P1.js`

**Description:** Requires :prop instead of v-bind:prop by default, preserving arguments/modifiers and bindings. Argumentless v-bind="object" remains. Default sameNameShorthand is ignore: it does not force :id="id" to become :id or vice versa. Dot property shorthand is treated by the native source.

**Before**
```vue
<UserCard v-bind:name="name" />
```

**After**
```vue
<UserCard :name="name" />
```

### 108. vue/v-on-event-hyphenation

**Implementation:** Written: [vue-templates-require-kebab-case-component-events-P1.js](rules/general/vue-templates-require-kebab-case-component-events-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-require-kebab-case-component-events-P1.js`

**Description:** Requires hyphenated event-listener names on custom components. This preset explicitly sets always and autofix: true. No extra ignored names/tags are configured; native DOM events and dynamic event arguments have different handling. Preserve modifiers and the child event contract.

**Before**
```vue
<UserCard @nameChanged="handleName" />
```

**After**
```vue
<UserCard @name-changed="handleName" />
```

### 109. vue/v-on-style

**Implementation:** Written: [vue-templates-require-v-on-shorthand-P1.js](rules/general/vue-templates-require-v-on-shorthand-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-require-v-on-shorthand-P1.js`

**Description:** Requires @event rather than v-on:event by default. Preserve dynamic arguments, modifiers, and handler text. Argumentless v-on="listeners" remains because it has no @ shorthand.

**Before**
```vue
<button v-on:click="save">Save</button>
```

**After**
```vue
<button @click="save">Save</button>
```

### 110. vue/v-slot-style

**Implementation:** Written: [vue-templates-require-slot-directive-style-P1.js](rules/general/vue-templates-require-slot-directive-style-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-require-slot-directive-style-P1.js`

**Description:** Defaults to # shorthand for named/default slots on template elements, and argumentless v-slot for a default slot directly on a component. It does not require inventing bindings or moving named slots onto the component; placement validation is separate.

**Before**
```vue
<Card><template v-slot:header>Title</template></Card>
<List v-slot:default="slotProps">{{ slotProps.item }}</List>
```

**After**
```vue
<Card><template #header>Title</template></Card>
<List v-slot="slotProps">{{ slotProps.item }}</List>
```

### 111. vue/attributes-order

**Decision:** Deferred to `/Users/christopher/Projects/workspace/TODO.md` for a larger custom rule. Native policy is not approved.

**Proposed custom name:** `vue-templates-require-native-attribute-group-order-P2.js`

**Description:** Orders attribute groups as: definition (is), list rendering (v-for), conditionals (v-if/v-else-if/v-else/v-show/v-cloak), render modifiers (v-once/v-pre), global (id), unique and slot (ref/key/slot, same rank), two-way binding (v-model), other directives (including v-memo), other attributes (dynamic/static/Boolean, same rank), events, content (v-html/v-text). Alphabetical and line-length sorting are off. Object v-bind override order must be preserved or changed explicitly; native fixes can become suggestions when precedence changes.

**Before**
```vue
<input @input="update" id="name" v-model="name">
```

**After**
```vue
<input id="name" v-model="name" @input="update">
```

### 112. vue/block-order

**Decision:** Rejected. User answered “no”. Existing custom script → template → style order is stricter; do not add duplicate native-default coverage.

**Proposed custom name:** `vue-files-require-script-and-template-before-style-P2.js`

**Description:** Default top-level block groups are [[script, template], style]: script and template may appear in either order, but both precede style. It does NOT enforce script before template. Unknown custom blocks are not implicitly banned. A strict script/template/style sequence would be an explicitly recorded extension.

**Before**
```vue
<style scoped>.title { color: red; }</style>
<template><h1 class="title">Hello</h1></template>
<script setup></script>
```

**After**
```vue
<template><h1 class="title">Hello</h1></template>
<script setup></script>
<style scoped>.title { color: red; }</style>
```

### 113. vue/no-lone-template

**Implementation:** Written: [vue-templates-ban-lone-template-elements-P1.js](rules/general/vue-templates-ban-lone-template-elements-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-ban-lone-template-elements-P1.js`

**Description:** Rejects nested template elements without a structural/slot role. Allows recognized if/else/else-if/for/slot directives and supported legacy slot attributes. Top-level SFC template blocks are exempt. Default ignoreAccessible is false, so id/ref alone does not exempt an otherwise lone nested template. Unwrapping may need manual scope/rendering review.

**Before**
```vue
<div><template><span>Hello</span></template></div>
```

**After**
```vue
<div><span>Hello</span></div>
```

### 114. vue/no-multiple-slot-args

**Implementation:** Written: [vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js](rules/general/vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js`

**Description:** Rejects more than one argument and spread arguments in recognized slot-function calls. Pass one props object instead; zero arguments are allowed. It does not require exactly one argument or change unrelated function calls.

**Before**
```javascript
this.$slots.default(item, index)
```

**After**
```javascript
this.$slots.default({ item, index })
```

### 115. vue/no-required-prop-with-default

**Implementation:** Written: [vue-props-require-optional-defaulted-props-P1.js](rules/general/vue-props-require-optional-defaulted-props-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-props-require-optional-defaulted-props-P1.js`

**Description:** Requires props with defaults to be optional, covering recognized runtime required flags and typed props with supported defaults. Native autofix is off by default; suggestions are offered. Remove required:true or mark the TypeScript property optional only after reviewing the external contract.

**Before**
```javascript
defineProps({ label: { type: String, required: true, default: '' } })
```

**After**
```javascript
defineProps({ label: { type: String, required: false, default: '' } })
```

### 116. vue/no-v-html

**Decision:** Rejected. User answered “no”. Retain approved 051b component-only v-html ban; do not ban v-html on native elements.

**Proposed custom name:** `vue-templates-ban-v-html-P1.js`

**Description:** Rejects v-html because it renders raw HTML and can permit XSS. No ignorePattern is configured, so even names such as trustedHtml are reported. Escaped interpolation is appropriate for plain text; preserving intended rich markup requires a separate reviewed design, not a blind autofix.

**Before**
```vue
<div v-html="message" />
```

**After**
```vue
<div>{{ message }}</div>
```

### 117. vue/order-in-components

**Decision:** Rejected. User answered “no”.

**Proposed custom name:** `vue-scripts-require-component-option-order-P2.js`

**Description:** Orders recognized component options (and supported defineOptions objects). Default sequence: el, name, key, parent, functional, [delimiters/comments], [components/directives/filters], extends, mixins, [provide/inject], router guards, layout, middleware, validate, scrollToTop, transition, loading, inheritAttrs, model, [props/propsData], emits, slots, expose, setup, asyncData, data, fetch, head, computed, watch, watchQuery, lifecycle hooks, methods, [template/render], renderError. Same-bracket options share a rank. Router guards order beforeRouteEnter/beforeRouteUpdate/beforeRouteLeave; lifecycle order beforeCreate/created/beforeMount/mounted/beforeUpdate/updated/activated/deactivated/beforeUnmount/unmounted/beforeDestroy/destroyed/renderTracked/renderTriggered/errorCaptured. Unknown options are not assigned an order. This does not order arbitrary script-setup declarations; side-effectful property moves require manual review.

**Before**
```javascript
export default {
  methods: { save() {} },
  props: { label: String },
  name: 'UserCard',
}
```

**After**
```javascript
export default {
  name: 'UserCard',
  props: { label: String },
  methods: { save() {} },
}
```

### 118. vue/this-in-template

**Implementation:** Written: [vue-templates-ban-redundant-this-P1.js](rules/general/vue-templates-ban-redundant-this-P1.js).

**Decision:** Approved. Specification recorded in approved.md.

**Proposed custom name:** `vue-templates-ban-redundant-this-P1.js`

**Description:** Removes redundant this access in template expressions when the property name is statically known, is an eligible identifier, and is not shadowed by a template binding. Native skips standalone this, unresolved dynamic properties, reserved/unsupported names, and shadowed names rather than banning every occurrence. Script this usage is outside scope.

**Before**
```vue
<span>{{ this.name }}</span>
```

**After**
```vue
<span>{{ name }}</span>
```
