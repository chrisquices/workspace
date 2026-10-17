<script setup lang="ts">
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from 'workspace-packages/ui/resizable'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Resizable</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Panels separated by draggable handles — for split views, editors, and adjustable layouts.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Horizontal -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Horizontal</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ResizablePanelGroup
          direction="horizontal"
          class="h-48 max-w-xl rounded-lg border border-border">
          <ResizablePanel :default-size="50">
            <div class="flex h-full items-center justify-center p-4">
              <span class="text-sm font-medium text-foreground">One</span>
            </div>
          </ResizablePanel>

          <!-- Handle -->
          <ResizableHandle />
          <ResizablePanel :default-size="50">
            <div class="flex h-full items-center justify-center p-4">
              <span class="text-sm font-medium text-foreground">Two</span>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Vertical, with handle &amp; nesting -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Vertical, with handle &amp; nesting</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ResizablePanelGroup
          direction="horizontal"
          class="h-64 max-w-xl rounded-lg border border-border">
          <ResizablePanel :default-size="40">
            <div class="flex h-full items-center justify-center p-4">
              <span class="text-sm font-medium text-foreground">Sidebar</span>
            </div>
          </ResizablePanel>

          <!-- Handle -->
          <ResizableHandle with-handle />
          <ResizablePanel :default-size="60">
            <ResizablePanelGroup direction="vertical">
              <ResizablePanel :default-size="55">
                <div class="flex h-full items-center justify-center p-4">
                  <span class="text-sm font-medium text-foreground">Content</span>
                </div>
              </ResizablePanel>

              <!-- Handle -->
              <ResizableHandle with-handle />
              <ResizablePanel :default-size="45">
                <div class="flex h-full items-center justify-center p-4">
                  <span class="text-sm font-medium text-foreground">Console</span>
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
