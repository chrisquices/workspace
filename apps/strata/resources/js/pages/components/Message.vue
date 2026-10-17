<script setup lang="ts">
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from 'workspace-packages/ui/message'
import { Bubble, BubbleContent } from 'workspace-packages/ui/bubble'
import { Avatar, AvatarFallback, AvatarImage } from 'workspace-packages/ui/avatar'
import {Card, CardContent} from "workspace-packages/ui/card";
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
    <ComponentHeaderTitle>Message</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A chat message layout — avatar, header, bubble, and footer, aligned left or right.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Conversation -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Conversation</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card>
          <CardContent>
            <MessageGroup class="w-full">
              <Message align="start">
                <MessageAvatar>

                  <!-- Ada -->
                  <Avatar size="sm">
                    <AvatarImage :src="testImg" alt="Ada" />
                    <AvatarFallback>AL</AvatarFallback>
                  </Avatar>
                </MessageAvatar>
                <MessageContent>
                  <Bubble variant="primary" align="start">
                    <BubbleContent>Morning!</BubbleContent>
                    <BubbleContent>The token audit is done — everything's mapped.</BubbleContent>
                    <BubbleContent>We're good to proceed.</BubbleContent>
                  </Bubble>
                  <MessageFooter>9:41 AM</MessageFooter>
                </MessageContent>
              </Message>

              <Message align="end">
                <MessageAvatar>

                  <!-- ME -->
                  <Avatar size="sm">
                    <AvatarFallback>ME</AvatarFallback>
                  </Avatar>
                </MessageAvatar>
                <MessageContent>
                  <Bubble variant="secondary" align="end">
                    <BubbleContent>Amazing. No dead tokens left?</BubbleContent>
                  </Bubble>
                  <MessageFooter>9:42 AM · Delivered</MessageFooter>
                </MessageContent>
              </Message>

              <Message align="start">
                <MessageAvatar>

                  <!-- Ada -->
                  <Avatar size="sm">
                    <AvatarImage :src="testImg" alt="Ada" />
                    <AvatarFallback>AL</AvatarFallback>
                  </Avatar>
                </MessageAvatar>
                <MessageContent>
                  <Bubble variant="secondary" align="start">
                    <BubbleContent>Zero. Re-scanned the whole src tree. ✅</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            </MessageGroup>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
