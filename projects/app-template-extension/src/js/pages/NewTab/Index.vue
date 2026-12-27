<script setup lang="ts">
import WelcomeCard from "@components/WelcomeCard.vue";
import NewTabLayout from "@layouts/NewTabLayout.vue";
</script>

<template>
    <NewTabLayout ref="newTabLayout" key="new-tab-layout">
        <WelcomeCard ref="welcomeCard" key="welcome-card" />
    </NewTabLayout>
</template>

<style></style>
