<script setup lang="ts">
import { Badge } from '@components/badge'
import { Button } from '@components/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@components/card'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Card</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A surface that groups related content — header (title, description, action), content, and footer.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Basic -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Basic</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="w-80">
          <CardHeader>
            <CardTitle>Weekly digest</CardTitle>
            <CardDescription>A summary of everything that changed in your workspace this week.</CardDescription>
          </CardHeader>
          <CardContent>
            <span class="text-sm text-foreground">14 files added, 3 archived, and 2 shared with your team.</span>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With action -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With action</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="w-80">
          <CardHeader>
            <CardTitle>Total revenue</CardTitle>
            <CardDescription>Compared to last month</CardDescription>
            <CardAction>
              <Badge variant="secondary">This month</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div class="flex items-baseline gap-4">
              <span class="text-[2rem] font-semibold text-foreground tabular-nums">$48,120</span>
              <Badge variant="success">+12.4%</Badge>
            </div>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With divided footer -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With divided footer</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="w-80">
          <CardHeader>
            <CardTitle>Create project</CardTitle>
            <CardDescription>Deploy your new project in one click.</CardDescription>
          </CardHeader>
          <CardContent>
            <span class="text-sm text-foreground-muted">Project settings and framework selection go here.</span>
          </CardContent>
          <CardFooter class="justify-end border-t border-border-faint">
            <Button variant="secondary">Cancel</Button>
            <Button variant="primary">Deploy</Button>
          </CardFooter>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
