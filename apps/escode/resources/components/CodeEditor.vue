<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { editor } from 'monaco-editor'

const container = useTemplateRef<HTMLDivElement>('container')
let instance: editor.IStandaloneCodeEditor | undefined

const exampleCode = String.raw`<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TaskController extends Controller
{
    public function index(): JsonResponse
    {
        $tasks = Task::query()->latest()->paginate(15);

        return response()->json($tasks);
    }

    public function show(Task $task): JsonResponse
    {
        return response()->json($task);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'completed' => ['sometimes', 'boolean'],
        ]);

        $task = Task::create($data);

        return response()->json($task, 201);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'completed' => ['sometimes', 'boolean'],
        ]);

        $task->update($data);

        return response()->json($task);
    }

    public function destroy(Task $task): Response
    {
        $task->delete();

        return response()->noContent();
    }
}
`

onMounted(async () => {
  const { editor } = await import('@/lib/monaco')

  if (!container.value) return

  editor.defineTheme('escode', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#00000000',
      'editorGutter.background': '#00000000',
      'minimap.background': '#00000000',
      'scrollbarSlider.background': '#ffffff24',
      'scrollbarSlider.hoverBackground': '#ffffff40',
      'scrollbarSlider.activeBackground': '#ffffff59',
    },
  })

  instance = editor.create(container.value, {
    value: exampleCode,
    language: 'php',
    theme: 'escode',
    lineNumbersMinChars: 1,
    minimap: { enabled: false },
    scrollbar: {
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
      verticalSliderSize: 6,
      horizontalSliderSize: 6,
      useShadows: false,
    },
    automaticLayout: true,
  })
})

onBeforeUnmount(() => {
  const model = instance?.getModel()
  instance?.dispose()
  model?.dispose()
})
</script>

<template>
  <div ref="container" class="h-full w-full min-h-0 min-w-0" />
</template>

<style scoped>
:deep(.monaco-scrollable-element > .scrollbar > .slider) {
  border-radius: 999px;
}
</style>
