<script setup lang="ts">
import {Inbox} from '@lucide/vue'
import {Button} from 'workspace-packages/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'workspace-packages/ui/empty'
import {Card, CardContent} from "workspace-packages/ui/card";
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
    <ComponentHeaderTitle>Empty</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A placeholder for empty states — media, title, description, and optional actions.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- With action -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With action</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>

            <!-- No items yet -->
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox/>
                </EmptyMedia>
                <EmptyTitle>No items yet</EmptyTitle>
                <EmptyDescription>Get started by creating your first item. It'll show up here.</EmptyDescription>
              </EmptyHeader>

              <EmptyContent>

                <!-- Create item -->
                <Button variant="primary">
                  Create item
                </Button>
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Title and description only -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Title and description only</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>

            <!-- Your inbox is empty -->
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox/>
                </EmptyMedia>
                <EmptyTitle>Your inbox is empty</EmptyTitle>
                <EmptyDescription>New messages will appear here as they arrive.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
