<script setup lang="ts">
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from 'workspace-packages/ui/table'
import {Card} from "workspace-packages/ui/card";
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const invoices = [
  { invoice: 'INV001', status: 'Paid', method: 'Credit Card', amount: '$250.00' },
  { invoice: 'INV002', status: 'Pending', method: 'PayPal', amount: '$150.00' },
  { invoice: 'INV003', status: 'Unpaid', method: 'Bank Transfer', amount: '$350.00' },
  { invoice: 'INV004', status: 'Paid', method: 'Credit Card', amount: '$450.00' },
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Table</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A responsive data table with header, body, footer, and caption slots.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Invoices -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Invoices</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="p-0">

          <!-- A list of your recent invoices. -->
          <Table>
            <TableCaption>A list of your recent invoices.</TableCaption>

            <TableHeader>
              <TableRow>

                <!-- Invoice -->
                <TableHead>
                  Invoice
                </TableHead>

                <!-- Status -->
                <TableHead>
                  Status
                </TableHead>

                <!-- Method -->
                <TableHead>
                  Method
                </TableHead>

                <!-- Amount -->
                <TableHead class="text-right">
                  Amount
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              <TableRow v-for="row in invoices" :key="row.invoice">

                <!-- Invoice -->
                <TableCell class="font-medium text-foreground">
                  {{ row.invoice }}
                </TableCell>

                <!-- Status -->
                <TableCell class="text-foreground-muted">
                  {{ row.status }}
                </TableCell>

                <!-- Method -->
                <TableCell class="text-foreground-muted">
                  {{ row.method }}
                </TableCell>

                <!-- Amount -->
                <TableCell class="text-right tabular-nums text-foreground">
                  {{ row.amount }}
                </TableCell>
              </TableRow>
            </TableBody>

            <TableFooter>
              <TableRow>
                <TableCell colspan="3">
                  Total
                </TableCell>
                <TableCell class="text-right tabular-nums">
                  $1,200.00
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
