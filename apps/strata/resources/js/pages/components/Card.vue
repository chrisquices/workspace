<script setup lang="ts">
import { Badge } from 'workspace-packages/ui/badge'
import { Button } from 'workspace-packages/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from 'workspace-packages/ui/card'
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

        <!-- Weekly digest -->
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

        <!-- Total revenue -->
        <Card class="w-80">
          <CardHeader>
            <CardTitle>Total revenue</CardTitle>
            <CardDescription>Compared to last month</CardDescription>
            <CardAction>

              <!-- This month -->
              <Badge variant="secondary">
                This month
              </Badge>
            </CardAction>
          </CardHeader>

          <CardContent>
            <div class="flex items-baseline gap-4">
              <span class="text-[2rem] font-semibold text-foreground tabular-nums">$48,120</span>

              <!-- +12.4% -->
              <Badge variant="success">
                +12.4%
              </Badge>
            </div>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With divided footer -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With divided footer</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Create project -->
        <Card class="w-80">
          <CardHeader>
            <CardTitle>Create project</CardTitle>
            <CardDescription>Deploy your new project in one click.</CardDescription>
          </CardHeader>

          <CardContent>
            <span class="text-sm text-foreground-muted">Project settings and framework selection go here.</span>
          </CardContent>

          <CardFooter class="justify-end border-t border-border-faint">

            <!-- Cancel -->
            <Button variant="secondary">
              Cancel
            </Button>

            <!-- Deploy -->
            <Button variant="primary">
              Deploy
            </Button>
          </CardFooter>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
