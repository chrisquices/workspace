<script setup lang="ts">
import { CodeBlock } from 'workspace-packages/ui/code-block'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const cssCode = [
  ':root {',
  '  /* content color rides the chroma knob — themes must not zero it */',
  '  --primary: oklch(0.72 calc(0.13 * var(--chroma-scale, 1)) var(--hue-accent));',
  '  --radius-lg: 0.875rem;   /* 14px */',
  '  --gap: 0.75rem;',
  '  --thumb: #fff;',
  '}',
].join('\n')

const jsCode = [
  'export function applyPrimary(hex) {',
  '  const { l, c, h } = hexToOklch(hex);',
  '  document.documentElement.style',
  "    .setProperty('--hue-accent', h);",
  '}',
].join('\n')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Code Block</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A titled code panel with a language badge, line numbers, and a copy button.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Examples -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Examples</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-6">
          <CodeBlock :code="cssCode" />
          <CodeBlock file-name="theme.js" language="js" :code="jsCode" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
