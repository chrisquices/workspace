<script setup lang="ts">
import {Inbox} from '@lucide/vue'
import {Button} from '@components/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@components/empty'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
import {Card, CardContent} from "@components/card";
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
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox/>
                </EmptyMedia>
                <EmptyTitle>No items yet</EmptyTitle>
                <EmptyDescription>
                  Get started by creating your first item. It'll show up here.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="primary">Create item</Button>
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
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox/>
                </EmptyMedia>
                <EmptyTitle>Your inbox is empty</EmptyTitle>
                <EmptyDescription>
                  New messages will appear here as they arrive.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
