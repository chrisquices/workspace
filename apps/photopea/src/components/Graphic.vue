<script setup lang="ts">
import { computed } from 'vue';
import { Move, Scan, CircleDashed, Lasso, Pentagon, Wand, Crop, Pipette, Bandage, Brush, Pencil, Stamp, Eraser, Blend, PaintBucket, Droplet, Triangle, Hand, Circle, Flame, Eclipse, PenTool, Type, MousePointer2, RectangleHorizontal, Minus, RotateCw, ZoomIn, ZoomOut, Eye, EyeOff, Lock, Unlock, Folder, FolderPlus, FilePlus, Trash2, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, X, Check, Square, CirclePlus, History, SlidersHorizontal, Palette, Navigation, Waves, Link, Copy, Save, Undo, Redo, Image, Settings2, Maximize, RotateCcw, CornerDownRight } from '@lucide/vue';
const props = defineProps<{
    name?: string;
}>();
const icons = { Move, Scan, CircleDashed, Lasso, Pentagon, Wand, Crop, Pipette, Bandage, Brush, Pencil, Stamp, Eraser, Blend, PaintBucket, Droplet, Triangle, Hand, Circle, Flame, Eclipse, PenTool, Type, MousePointer2, RectangleHorizontal, Minus, RotateCw, ZoomIn, ZoomOut, Eye, EyeOff, Lock, Unlock, Folder, FolderPlus, FilePlus, Trash2, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, X, Check, Square, CirclePlus, History, SlidersHorizontal, Palette, Navigation, Waves, Link, Copy, Save, Undo, Redo, Image, Settings2, Maximize, RotateCcw, CornerDownRight };
const icon = computed(function() {
    return icons[props.name as keyof typeof icons] || Square;
});
</script>
<template>
    <component :is="icon" :size="18" :stroke-width="1.6" />
</template>
