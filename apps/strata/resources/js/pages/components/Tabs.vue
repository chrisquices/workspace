<script setup lang="ts">
import {Tabs, TabsContent, TabsList, TabsTrigger} from 'workspace-packages/ui/tabs'
import {Input} from 'workspace-packages/ui/input'
import {Label} from 'workspace-packages/ui/label'
import {Button} from 'workspace-packages/ui/button'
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
    <ComponentHeaderTitle>Tabs</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Switch between related panels of content within the same context.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>

            <!-- Account -->
            <Tabs default-value="account" class="w-full">
              <TabsList class="w-full">
                <TabsTrigger value="account">Account</TabsTrigger>
                <TabsTrigger value="password">Password</TabsTrigger>
              </TabsList>

              <TabsContent value="account">
                <div class="flex flex-col gap-4 pt-4">
                  <div class="flex flex-col gap-4">
                    <Label for="t-name">Name</Label>
                    <Input
                      id="t-name"
                      default-value="Ada Lovelace" />
                  </div>
                  <div class="flex flex-col gap-4">
                    <Label for="t-user">Username</Label>
                    <Input
                      id="t-user"
                      default-value="@ada" />
                  </div>

                  <!-- Save changes -->
                  <Button class="w-fit">
                    Save changes
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="password">
                <div class="flex flex-col gap-4 pt-4">
                  <div class="flex flex-col gap-4">
                    <Label for="t-current">Current password</Label>
                    <Input
                      id="t-current"
                      type="password" />
                  </div>
                  <div class="flex flex-col gap-4">
                    <Label for="t-new">New password</Label>
                    <Input
                      id="t-new"
                      type="password" />
                  </div>

                  <!-- Update password -->
                  <Button class="w-fit">
                    Update password
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Multiple -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Multiple</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>

            <!-- Overview -->
            <Tabs default-value="overview" class="w-full max-w-md">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="analytics">Analytics</TabsTrigger>
                <TabsTrigger value="reports">Reports</TabsTrigger>
                <TabsTrigger value="notifications" disabled>Notifications</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <p class="py-4 text-sm text-foreground-muted">A high-level summary of your workspace activity.</p>
              </TabsContent>

              <TabsContent value="analytics">
                <p class="py-4 text-sm text-foreground-muted">Charts and metrics for the selected period.</p>
              </TabsContent>

              <TabsContent value="reports">
                <p class="py-4 text-sm text-foreground-muted">Exportable reports and scheduled digests.</p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
