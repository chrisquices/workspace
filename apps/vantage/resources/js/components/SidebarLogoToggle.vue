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
    readOnly: false,

    document: {
      version: 1,
      background: 'transparent',
      shapes: [],
      groups: [],
    },

    viewport: {
      camera: {
        x: 0,
        y: 0,
        zoom: 1,
      },

      wheel: {
        mode: 'zoom', // 'zoom', 'pan', or 'none'
      },

      zoom: {
        enabled: true,
        min: 0.1,
        max: 5,
        step: 1.25,

        pinch: {
          enabled: true,
        },
      },

      pan: {
        enabled: true,
        dragPan: {enabled: true},
      },

      rendering: {
        pixelRatio: window.devicePixelRatio,
      },
    },

    tools: {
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

    grid: {
      enabled: true,
      size: 15,
      color: '#94a3b8',

      snapping: {
        enabled: true,
      },
    },

    alignment: {
      snapping: {
        enabled: true,
        distance: 6,
        guide: '#b8c0cc',
      },
    },

    selection: {
      outline: '#b8c0cc',
      handle: '#ffffff',
      marquee: '#b8c0cc1a',
    },

    shapes: {
      overlap: {
        enabled: false,
      },

      label: {enabled: true},

      groupLabel: {enabled: true},

      stroke: {
        color: '#b8c0cc',
        width: 2,
        dash: 'solid',
      },

      fill: 'transparent',

      hover: {
        fill: '#b8c0cc40',
        pulsate: true,
      },

      selected: {
        fill: '#b8c0cc40',
        pulsate: true,
      },

      text: {
        fontFamily: 'sans-serif',
        fontSize: 20,
        fontWeight: 'normal',
        align: 'left',
        lineHeight: 1.25,
      },
    },

    measurements: {
      enabled: true,
      system: 'metric',
      baseUnit: 'm',
      unitsPerGridSpace: 0.25,
      display: 'auto',
      connector: '#b8c0cc',
    },

    shortcuts: {enabled: true},

    history: {
      enabled: true,
      limit: 100,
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
