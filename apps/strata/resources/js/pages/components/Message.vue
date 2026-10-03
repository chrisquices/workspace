<script setup lang="ts">
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
} from '@components/message'
import { Bubble, BubbleContent } from '@components/bubble'
import { Avatar, AvatarFallback, AvatarImage } from '@components/avatar'
import testImg from '@assets/demo/img-1080x1080.png?url'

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
