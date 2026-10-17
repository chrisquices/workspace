<script setup lang="ts">
import { ref } from 'vue'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSeparator, FieldSet, FieldTitle } from 'workspace-packages/ui/field'
import { Input } from 'workspace-packages/ui/input'
import { Textarea } from 'workspace-packages/ui/textarea'
import { Switch } from 'workspace-packages/ui/switch'
import { Checkbox } from 'workspace-packages/ui/checkbox'
import { RadioGroup, RadioGroupItem } from 'workspace-packages/ui/radio-group'
import { Button } from 'workspace-packages/ui/button'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const plan = ref('pro')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Field</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Layout primitives for building form fields — label, description, error, and grouping,
      orientation-aware and composable with any control.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Email -->
        <Field orientation="vertical" class="max-w-sm">
          <FieldLabel for="field-email">Email</FieldLabel>
          <Input
            id="field-email"
            type="email"
            placeholder="you@example.com" />
          <FieldDescription>We'll only use this to send you receipts.</FieldDescription>
        </Field>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Field group -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Field group</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <FieldGroup class="max-w-sm">

          <!-- Name -->
          <Field orientation="vertical">
            <FieldLabel for="field-name">Name</FieldLabel>
            <Input
              id="field-name"
              placeholder="Ada Lovelace" />
          </Field>

          <!-- Username -->
          <Field orientation="vertical">
            <FieldLabel for="field-username">Username</FieldLabel>
            <Input
              id="field-username"
              placeholder="ada" />
            <FieldDescription>This is your public display name.</FieldDescription>
          </Field>

          <!-- Bio -->
          <Field orientation="vertical">
            <FieldLabel for="field-bio">Bio</FieldLabel>
            <Textarea id="field-bio" placeholder="Tell us a little about yourself" />
          </Field>
        </FieldGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Horizontal orientation -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Horizontal orientation</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Marketing emails -->
        <Field orientation="horizontal" class="max-w-sm">
          <FieldContent>
            <FieldTitle>Marketing emails</FieldTitle>
            <FieldDescription>Receive updates about new features and offers.</FieldDescription>
          </FieldContent>
          <Switch :default-value="true" />
        </Field>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Responsive orientation -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Responsive orientation</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <FieldGroup class="max-w-sm">

          <!-- Two-factor authentication -->
          <Field orientation="responsive">
            <FieldContent>
              <FieldTitle>Two-factor authentication</FieldTitle>
              <FieldDescription>Stacks on narrow containers, sits inline once there's room.</FieldDescription>
            </FieldContent>
            <Switch />
          </Field>
        </FieldGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Choice cards -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Choice cards</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <RadioGroup v-model="plan" class="max-w-sm gap-3">
          <FieldLabel for="field-plan-free" class="cursor-pointer">

            <!-- Free -->
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>Free</FieldTitle>
                <FieldDescription>For individuals just getting started.</FieldDescription>
              </FieldContent>
              <RadioGroupItem id="field-plan-free" value="free" />
            </Field>
          </FieldLabel>
          <FieldLabel for="field-plan-pro" class="cursor-pointer">

            <!-- Pro -->
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>Pro</FieldTitle>
                <FieldDescription>For teams that need more room to grow.</FieldDescription>
              </FieldContent>
              <RadioGroupItem id="field-plan-pro" value="pro" />
            </Field>
          </FieldLabel>
        </RadioGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Fieldset with legend -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Fieldset with legend</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Notifications -->
        <FieldSet class="max-w-sm">
          <FieldLegend>Notifications</FieldLegend>
          <FieldDescription>Choose what you want to be notified about.</FieldDescription>
          <FieldGroup data-slot="checkbox-group">

            <!-- Comments -->
            <Field orientation="horizontal">
              <Checkbox id="field-notif-comments" :default-value="true" />
              <FieldLabel for="field-notif-comments" class="font-normal">Comments</FieldLabel>
            </Field>

            <!-- Mentions -->
            <Field orientation="horizontal">
              <Checkbox id="field-notif-mentions" />
              <FieldLabel for="field-notif-mentions" class="font-normal">Mentions</FieldLabel>
            </Field>
          </FieldGroup>
        </FieldSet>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Separator -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Separator</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <FieldGroup class="max-w-sm">
          <Field orientation="vertical">

            <!-- Continue with Google -->
            <Button variant="outline">
              Continue with Google
            </Button>
          </Field>
          <FieldSeparator>Or continue with</FieldSeparator>

          <!-- Email -->
          <Field orientation="vertical">
            <FieldLabel for="field-separator-email">Email</FieldLabel>
            <Input
              id="field-separator-email"
              type="email"
              placeholder="you@example.com" />
          </Field>
        </FieldGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Invalid -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Invalid</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Email -->
        <Field orientation="vertical" data-invalid="true" class="max-w-sm">
          <FieldLabel for="field-invalid-email">Email</FieldLabel>
          <Input
            id="field-invalid-email"
            type="email"
            default-value="not-an-email" />
          <FieldError>Enter a valid email address.</FieldError>
        </Field>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Email -->
        <Field orientation="vertical" data-disabled="true" class="max-w-sm">
          <FieldLabel for="field-disabled-email">Email</FieldLabel>
          <Input
            id="field-disabled-email"
            placeholder="you@example.com"
            disabled />
          <FieldDescription>Managed by your organization.</FieldDescription>
        </Field>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
