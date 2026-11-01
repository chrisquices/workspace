<script setup lang="ts">
import {PanelLeft} from '@lucide/vue';
import {SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar} from 'workspace-packages/ui/sidebar';
import vantageLogo from '@/../img/vantage.png';
import {createCanvas} from "../../../../../shared/packages/js/ui-engines/src/canvas";

// region --- Sidebar State ----------------------------------------------------------------------------------------------------------------
const {toggleSidebar} = useSidebar();

createCanvas({
  element: canvasElement,

  config: {
    document: {
      document: {
        version: 1,
        background: 'transparent',
        shapes: [],
        groups: [],
      },
    },

    tools: {
      enabled: true,
      activeTool: 'select',
      select: {enabled: true},
      hand: {enabled: true},
      draw: {enabled: true},
      eraser: {enabled: true},
      rectangle: {enabled: true},
      ellipse: {enabled: true},
      diamond: {enabled: true},
      triangle: {enabled: true},
      line: {enabled: true},
      arrow: {enabled: true},
      text: {enabled: true},
      note: {enabled: true},
    },

    viewport: {
      camera: {
        x: 0,
        y: 0,
        zoom: 1,
      },
      zoom: {
        min: 0.1,
        max: 5,
        step: 1.25,
        wheelZoom: {enabled: true},
        pinchZoom: {enabled: true},
      },
      pan: {
        wheelMode: 'zoom',
        dragPan: {enabled: true},
      },
      rendering: {
        pixelRatio: window.devicePixelRatio,
      },
    },

    grid: {
      enabled: true,
      size: 15,
      color: '#94a3b8',
    },

    snapping: {enabled: true, distance: 6},

    shapes: {
      enabled: false,
      shapeDefinitions: [],

      style: {
        stroke: '#b8c0cc',
        fill: 'transparent',
        strokeWidth: 2,
        dash: 'solid',
        fontFamily: 'sans-serif',
        fontSize: 20,
        fontWeight: 'normal',
        textAlign: 'left',
        lineHeight: 1.25,
      },

      shapeStates: {
        hoverFill: '#b8c0cc40',
        selectedFill: '#b8c0cc40',
        selectedPulse: true,
      },
    },

    overlays: {
      color: '#b8c0cc',
      handleFill: '#ffffff',
      marqueeFill: '#b8c0cc1a',
      snapGuide: '#b8c0cc',
    },

    labels: {
      labelsEnabled: true,
      groupLabelsEnabled: true,
    },

    measurements: {
      system: 'metric',
      baseUnit: 'm',
      unitsPerGridSpace: 0.25,
      display: 'auto',
      labelsEnabled: true,
      connectorColor: '#b8c0cc',
    },

    input: {
      keyboardShortcutsEnabled: true,
    },

    history: {
      historyLimit: 100,
    },

    limits: {
      maxShapes: 10000,
      maxPointsPerShape: 100000,
      maxTextLength: 100000,
    },

    events: {
      onChange(state) {
      },
      onError(error) {
      },
      onShapeDoubleClick(shapeId) {
      },
      onLabelDoubleClick(shapeId) {
      },
      onGroupLabelDoubleClick(groupId) {
      },
      onLockDoubleClick(shapeId) {
      },
    },
  },
});

// endregion
</script>

<template>
  <SidebarMenu>
    <SidebarMenuItem class="group/logo">
      <SidebarMenuButton @click="toggleSidebar">
                <span class="relative size-4 shrink-0">
                    <img :src="vantageLogo" alt="" class="absolute inset-0 size-full object-contain group-hover/logo:opacity-0 group-has-[:focus-visible]/logo:opacity-0"/>
                    <PanelLeft class="absolute inset-0 size-full opacity-0 group-hover/logo:opacity-100 group-has-[:focus-visible]/logo:opacity-100"/>
                </span>
        <span class="font-semibold tracking-wide group-data-[collapsible=icon]:hidden">Vantage</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>
</template>
