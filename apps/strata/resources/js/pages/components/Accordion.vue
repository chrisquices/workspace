<script setup lang="ts">
import {ref} from 'vue';
import {Accordion} from 'workspace-packages/ui/accordion';
import {AccordionItem} from 'workspace-packages/ui/accordion';
import {AccordionTrigger} from 'workspace-packages/ui/accordion';
import {AccordionContent} from 'workspace-packages/ui/accordion';
import {Card, CardContent} from "workspace-packages/ui/card";
import {Button} from "workspace-packages/ui/button";
import ComponentContent from "@/components/catalog/ComponentContent.vue";
import ComponentHeader from '@/components/catalog/ComponentHeader.vue';
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue';
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue';
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue';
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue';
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue';

const frequentlyAskedQuestions = [
  {
    value: 'shipping',
    question: 'How long does shipping take?',
    answer: 'Orders leave the warehouse within 24 hours and arrive in 3–5 business days for domestic addresses.'
  },
  {
    value: 'returns',
    question: 'What is the return policy?',
    answer: 'Anything can come back within 30 days, unworn and in original packaging, for a full refund.'
  },
  {
    value: 'warranty',
    question: 'Is there a warranty?',
    answer: 'Every product carries a two-year warranty covering manufacturing defects.'
  },
];

const multipleOpenValues = ref(['returns', 'warranty']);
const controlled = ref<string | undefined>(undefined);
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Accordion</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Vertically stacked disclosure sections built on reka-ui — single or multiple
      open items, animated height, full keyboard navigation.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <Accordion collapsible default-value="shipping">
              <AccordionItem v-for="item in frequentlyAskedQuestions" :key="item.value" :value="item.value">
                <AccordionTrigger>{{ item.question }}</AccordionTrigger>

                <AccordionContent>{{ item.answer }}</AccordionContent>
              </AccordionItem>
            </Accordion>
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
            <Accordion v-model="multipleOpenValues" type="multiple">
              <AccordionItem v-for="item in frequentlyAskedQuestions" :key="item.value" :value="item.value">
                <AccordionTrigger>{{ item.question }}</AccordionTrigger>

                <AccordionContent>{{ item.answer }}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Non-collapsible -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Non-collapsible</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <Accordion :collapsible="false" default-value="shipping">
              <AccordionItem v-for="item in frequentlyAskedQuestions" :key="item.value" :value="item.value">
                <AccordionTrigger>{{ item.question }}</AccordionTrigger>

                <AccordionContent>{{ item.answer }}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <Accordion>
              <AccordionItem value="shipping">
                <AccordionTrigger>{{ frequentlyAskedQuestions[0].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[0].answer }}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="returns" disabled>
                <AccordionTrigger>{{ frequentlyAskedQuestions[1].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[1].answer }}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="warranty">
                <AccordionTrigger>{{ frequentlyAskedQuestions[2].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[2].answer }}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Kept in the DOM -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Kept in the DOM</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <Accordion :unmount-on-hide="false">
              <AccordionItem :value="frequentlyAskedQuestions[0].value">
                <AccordionTrigger>{{ frequentlyAskedQuestions[0].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[0].answer }}</AccordionContent>
              </AccordionItem>
              <AccordionItem :value="frequentlyAskedQuestions[1].value">
                <AccordionTrigger>{{ frequentlyAskedQuestions[1].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[1].answer }}</AccordionContent>
              </AccordionItem>
              <AccordionItem :value="frequentlyAskedQuestions[2].value" :unmount-on-hide="true">
                <AccordionTrigger>{{ frequentlyAskedQuestions[2].question }}</AccordionTrigger>

                <AccordionContent>{{ frequentlyAskedQuestions[2].answer }}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Controlled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Controlled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <div class="mb-4 flex flex-wrap items-center gap-4">
              <Button v-for="item in frequentlyAskedQuestions" :key="item.value" type="button" variant="secondary" size="sm" @click="controlled = item.value">
                Open {{ item.value }}
              </Button>

              <!-- Close all -->
              <Button type="button" variant="secondary" size="sm" @click="controlled = undefined">
                Close all
              </Button>
            </div>
            <Accordion v-model="controlled" v-slot="{ modelValue }">
              <AccordionItem v-for="item in frequentlyAskedQuestions" :key="item.value" :value="item.value">
                <AccordionTrigger>{{ item.question }}</AccordionTrigger>

                <AccordionContent>{{ item.answer }}</AccordionContent>
              </AccordionItem>
              <p class="pt-3 font-mono text-xs text-foreground-muted">model: {{ modelValue ?? 'undefined' }}</p>
            </Accordion>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Right-to-left -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Right-to-left</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <div dir="rtl">

              <!-- כמה זמן לוקח המשלוח? -->
              <Accordion default-value="one">
                <AccordionItem value="one">
                  <AccordionTrigger>כמה זמן לוקח המשלוח?</AccordionTrigger>

                  <AccordionContent>הזמנות יוצאות מהמחסן תוך 24 שעות ומגיעות בתוך 3–5 ימי עסקים.</AccordionContent>
                </AccordionItem>
                <AccordionItem value="two">
                  <AccordionTrigger>מהי מדיניות ההחזרות?</AccordionTrigger>

                  <AccordionContent>ניתן להחזיר כל פריט תוך 30 יום, ללא שימוש ובאריזה המקורית.</AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>

</template>
