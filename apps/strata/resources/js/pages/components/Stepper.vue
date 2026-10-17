<script setup lang="ts">
import { ref } from 'vue'
import { Check } from '@lucide/vue'
import { Stepper, StepperDescription, StepperIndicator, StepperItem, StepperSeparator, StepperTitle, StepperTrigger } from 'workspace-packages/ui/stepper'
import { Button } from 'workspace-packages/ui/button'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const steps = [
  { step: 1, title: 'Cart', description: 'Review your items' },
  { step: 2, title: 'Shipping', description: 'Add an address' },
  { step: 3, title: 'Payment', description: 'Enter your details' },
]

const step = ref(1)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Stepper</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A sequence of steps for multi-stage flows — checkout, onboarding, or any wizard with a clear order.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Stepper v-model="step" v-slot="{ nextStep, prevStep, isFirstStep, isLastStep }" class="w-full max-w-xl">
          <div class="flex w-full">
            <StepperItem
                v-for="s in steps" :key="s.step"
                v-slot="{ state }"
                :step="s.step"
                class="flex-1">
              <StepperTrigger>
                <StepperIndicator>
                  <Check v-if="state === 'completed'" class="size-4" />
                  <template v-else>{{ s.step }}</template>
                </StepperIndicator>
                <div class="flex flex-col gap-0.5">
                  <StepperTitle>{{ s.title }}</StepperTitle>
                  <StepperDescription>{{ s.description }}</StepperDescription>
                </div>
              </StepperTrigger>
              <StepperSeparator v-if="s.step !== steps.length" class="flex-1" />
            </StepperItem>
          </div>

          <div class="mt-6 flex justify-end gap-2">

            <!-- Back -->
            <Button variant="outline" :disabled="isFirstStep" @click="prevStep">
              Back
            </Button>
            <Button @click="() => !isLastStep && nextStep()">
              {{ isLastStep ? 'Finish' : 'Next' }}
            </Button>
          </div>
        </Stepper>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Vertical orientation -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Vertical orientation</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Stepper orientation="vertical" :default-value="2" class="flex w-full max-w-xs flex-col items-start gap-0">
          <StepperItem
              v-for="s in steps" :key="s.step"
              v-slot="{ state }"
              :step="s.step"
              class="flex-col items-start gap-0">
            <StepperTrigger class="flex-row items-start gap-3 text-left">
              <StepperIndicator>
                <Check v-if="state === 'completed'" class="size-4" />
                <template v-else>{{ s.step }}</template>
              </StepperIndicator>
              <div class="flex flex-col gap-0.5 pt-1">
                <StepperTitle>{{ s.title }}</StepperTitle>
                <StepperDescription>{{ s.description }}</StepperDescription>
              </div>
            </StepperTrigger>

            <!-- Separator -->
            <StepperSeparator v-if="s.step !== steps.length" class="ml-5 h-6 w-px" />
          </StepperItem>
        </Stepper>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Non-linear -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Non-linear</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Stepper :linear="false" :default-value="1" class="w-full max-w-xl">
          <div class="flex w-full">
            <StepperItem
                v-for="s in steps" :key="s.step"
                v-slot="{ state }"
                :step="s.step"
                class="flex-1">
              <StepperTrigger>
                <StepperIndicator>
                  <Check v-if="state === 'completed'" class="size-4" />
                  <template v-else>{{ s.step }}</template>
                </StepperIndicator>
                <div class="flex flex-col gap-0.5">
                  <StepperTitle>{{ s.title }}</StepperTitle>
                  <StepperDescription>{{ s.description }}</StepperDescription>
                </div>
              </StepperTrigger>
              <StepperSeparator v-if="s.step !== steps.length" class="flex-1" />
            </StepperItem>
          </div>
        </Stepper>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled step -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled step</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Stepper :default-value="1" class="w-full max-w-xl">
          <div class="flex w-full">
            <StepperItem
                v-for="s in steps" :key="s.step"
                v-slot="{ state }"
                :step="s.step"
                :disabled="s.step === 2"
                class="flex-1">
              <StepperTrigger>
                <StepperIndicator>
                  <Check v-if="state === 'completed'" class="size-4" />
                  <template v-else>{{ s.step }}</template>
                </StepperIndicator>
                <div class="flex flex-col gap-0.5">
                  <StepperTitle>{{ s.title }}</StepperTitle>
                  <StepperDescription>{{ s.description }}</StepperDescription>
                </div>
              </StepperTrigger>
              <StepperSeparator v-if="s.step !== steps.length" class="flex-1" />
            </StepperItem>
          </div>
        </Stepper>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Completed -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Completed</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Stepper :default-value="steps.length" class="w-full max-w-xl">
          <div class="flex w-full">
            <StepperItem
                v-for="s in steps" :key="s.step"
                v-slot="{ state }"
                :step="s.step"
                class="flex-1">
              <StepperTrigger>
                <StepperIndicator>
                  <Check v-if="state === 'completed'" class="size-4" />
                  <template v-else>{{ s.step }}</template>
                </StepperIndicator>
                <div class="flex flex-col gap-0.5">
                  <StepperTitle>{{ s.title }}</StepperTitle>
                  <StepperDescription>{{ s.description }}</StepperDescription>
                </div>
              </StepperTrigger>
              <StepperSeparator v-if="s.step !== steps.length" class="flex-1" />
            </StepperItem>
          </div>
        </Stepper>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
