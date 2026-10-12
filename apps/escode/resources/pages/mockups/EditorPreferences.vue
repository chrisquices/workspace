<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { Switch } from 'workspace-packages/ui/switch'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import CodeEditor from '@/components/CodeEditor.vue'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
const code = ref(
  'const students = ["Sam", "Sofia", "Maya"];\n\nstudents.forEach((name) => {\n  console.log(`Welcome to Pragma, ${name}!`);\n});',
)
function reset() {
  Object.assign(demo.editorPreferences, {
    fontSize: '14',
    tabSize: '2',
    wordWrap: true,
    minimap: false,
  })
}
</script>
<template>
  <MockPage
    title="Editor preferences"
    description="Make the workspace comfortable. Changes apply to every mockup editor."
    eyebrow="Settings / Editor"
    ><div class="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card class="gap-5 p-6"
        ><Field orientation="vertical"
          ><FieldLabel for="font-size">Font size</FieldLabel
          ><NativeSelect id="font-size" v-model="demo.editorPreferences.fontSize"
            ><NativeSelectOption
              v-for="size in ['12', '14', '16', '18', '20']"
              :key="size"
              :value="size"
              >{{ size }} px</NativeSelectOption
            ></NativeSelect
          ></Field
        ><Field orientation="vertical"
          ><FieldLabel for="tab-size">Indent size</FieldLabel
          ><NativeSelect id="tab-size" v-model="demo.editorPreferences.tabSize"
            ><NativeSelectOption value="2">2 spaces</NativeSelectOption
            ><NativeSelectOption value="4">4 spaces</NativeSelectOption></NativeSelect
          ></Field
        ><label class="flex items-center justify-between text-sm"
          >Wrap long lines<Switch v-model="demo.editorPreferences.wordWrap" /></label
        ><label class="flex items-center justify-between text-sm"
          >Show minimap<Switch v-model="demo.editorPreferences.minimap" /></label
        ><Button variant="outline" @click="reset">Restore defaults</Button>
        <p role="status" class="text-xs text-muted-foreground">
          Saved automatically until this preview is reloaded.
        </p></Card
      ><Card class="gap-3 p-5"
        ><h2 class="text-sm font-semibold">Live preview</h2>
        <div class="h-80">
          <CodeEditor
            v-model="code"
            language="javascript"
            :options="{
              fontSize: Number(demo.editorPreferences.fontSize),
              tabSize: Number(demo.editorPreferences.tabSize),
              wordWrap: demo.editorPreferences.wordWrap ? 'on' : 'off',
              minimap: { enabled: demo.editorPreferences.minimap },
            }"
          />
        </div>
        <p class="text-xs text-muted-foreground">
          The editor supports keyboard navigation. Press Escape, then Tab to leave the editor. Use
          the editor context menu for its command palette.
        </p></Card
      >
    </div></MockPage
  >
</template>
