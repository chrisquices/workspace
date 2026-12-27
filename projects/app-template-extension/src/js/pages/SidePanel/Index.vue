<script setup lang="ts">
import WelcomeCard from "@components/WelcomeCard.vue";
import SidePanelLayout from "@layouts/SidePanelLayout.vue";
</script>

<template>
    <SidePanelLayout ref="sidePanelLayout" key="side-panel-layout">
        <WelcomeCard ref="welcomeCard" key="welcome-card" />
    </SidePanelLayout>
</template>

<style></style>
