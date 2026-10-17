<script setup lang="ts">
import { FileText, Image as ImageIcon, X } from '@lucide/vue'
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from 'workspace-packages/ui/attachment'
import testImg from '@assets/img-1080x1080.png?url'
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
    <ComponentHeaderTitle>Attachment</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A card representing an uploaded file — with media thumbnail, title, size, and actions.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- File card -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>File card</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- quarterly-report.pdf -->
        <Attachment class="w-80">
          <AttachmentMedia>
            <FileText />
          </AttachmentMedia>

          <AttachmentContent>
            <AttachmentTitle>quarterly-report.pdf</AttachmentTitle>
            <AttachmentDescription>2.4 MB · PDF document</AttachmentDescription>
          </AttachmentContent>

          <AttachmentActions>
            <AttachmentAction><X /></AttachmentAction>
          </AttachmentActions>
        </Attachment>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- States -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>States</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">

          <!-- Drop a file to upload -->
          <Attachment state="idle" class="w-80">
            <AttachmentMedia>
              <ImageIcon />
            </AttachmentMedia>

            <AttachmentContent>
              <AttachmentTitle>Drop a file to upload</AttachmentTitle>
              <AttachmentDescription>PNG, JPG up to 10 MB</AttachmentDescription>
            </AttachmentContent>
          </Attachment>

          <!-- broken-upload.zip -->
          <Attachment state="error" class="w-80">
            <AttachmentMedia>
              <FileText />
            </AttachmentMedia>

            <AttachmentContent>
              <AttachmentTitle>broken-upload.zip</AttachmentTitle>
              <AttachmentDescription>Upload failed — try again</AttachmentDescription>
            </AttachmentContent>

            <AttachmentActions>
              <AttachmentAction><X /></AttachmentAction>
            </AttachmentActions>
          </Attachment>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Image (vertical) -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Image (vertical)</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- cover.jpg -->
        <Attachment orientation="vertical">
          <AttachmentMedia variant="image">
            <img :src="testImg" alt="Preview" />
          </AttachmentMedia>

          <AttachmentContent>
            <AttachmentTitle>cover.jpg</AttachmentTitle>
            <AttachmentDescription>1.1 MB</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Group -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Group</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <AttachmentGroup class="max-w-lg">
          <Attachment v-for="n in 4" :key="n" size="sm">
            <AttachmentMedia>
              <FileText />
            </AttachmentMedia>

            <AttachmentContent>
              <AttachmentTitle>file-{{ n }}.pdf</AttachmentTitle>
              <AttachmentDescription>{{ n }}.2 MB</AttachmentDescription>
            </AttachmentContent>
          </Attachment>
        </AttachmentGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
