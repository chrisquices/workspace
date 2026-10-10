<script setup lang="ts">
import CodeEditor from '@/components/CodeEditor.vue'
import {ChevronsUpDown} from '@lucide/vue'
import {Button} from 'workspace-packages/ui/button'
import {Card} from 'workspace-packages/ui/card'
import {Tree} from 'workspace-packages/ui/tree'

defineOptions({name: 'EditorPage'})

const fileTree = [
  {
    id: 'app',
    label: 'app',
    children: [
      {
        id: 'app/Http',
        label: 'Http',
        defaultOpen: true,
        children: [
          {
            id: 'app/Http/Controllers',
            label: 'Controllers',
            defaultOpen: true,
            children: [
              {id: 'app/Http/Controllers/Controller.php', label: 'Controller.php'},
              {id: 'app/Http/Controllers/TaskController.php', label: 'TaskController.php'},
            ],
          },
          {
            id: 'app/Http/Requests',
            label: 'Requests',
            children: [{id: 'app/Http/Requests/StoreTaskRequest.php', label: 'StoreTaskRequest.php'}],
          },
        ],
      },
      {
        id: 'app/Models',
        label: 'Models',
        children: [
          {id: 'app/Models/User.php', label: 'User.php'},
          {id: 'app/Models/Task.php', label: 'Task.php'},
        ],
      },
      {
        id: 'app/Providers',
        label: 'Providers',
        children: [{id: 'app/Providers/AppServiceProvider.php', label: 'AppServiceProvider.php'}],
      },
    ],
  },
  {
    id: 'bootstrap', label: 'bootstrap', defaultOpen: false,
    children: [{id: 'bootstrap/app.php', label: 'app.php'}],
  },
  {
    id: 'config', label: 'config', defaultOpen: false,
    children: [
      {id: 'config/app.php', label: 'app.php'},
      {id: 'config/database.php', label: 'database.php'},
    ],
  },
  {
    id: 'database', label: 'database', defaultOpen: false,
    children: [
      {
        id: 'database/migrations', label: 'migrations',
        children: [{id: 'database/migrations/2026_01_01_000000_create_tasks_table.php', label: '2026_01_01_000000_create_tasks_table.php'}],
      },
      {
        id: 'database/seeders', label: 'seeders',
        children: [{id: 'database/seeders/DatabaseSeeder.php', label: 'DatabaseSeeder.php'}],
      },
    ],
  },
  {
    id: 'public', label: 'public', defaultOpen: false,
    children: [{id: 'public/index.php', label: 'index.php'}],
  },
  {
    id: 'resources', label: 'resources', defaultOpen: false,
    children: [
      {id: 'resources/css', label: 'css', children: [{id: 'resources/css/app.css', label: 'app.css'}]},
      {id: 'resources/js', label: 'js', children: [{id: 'resources/js/app.js', label: 'app.js'}]},
      {id: 'resources/views', label: 'views', children: [{id: 'resources/views/welcome.blade.php', label: 'welcome.blade.php'}]},
    ],
  },
  {
    id: 'routes', label: 'routes',
    children: [
      {id: 'routes/web.php', label: 'web.php'},
      {id: 'routes/console.php', label: 'console.php'},
    ],
  },
  {
    id: 'storage', label: 'storage', defaultOpen: false,
    children: [{id: 'storage/logs', label: 'logs', children: [{id: 'storage/logs/laravel.log', label: 'laravel.log'}]}],
  },
  {
    id: 'tests', label: 'tests', defaultOpen: false,
    children: [{id: 'tests/Feature', label: 'Feature', children: [{id: 'tests/Feature/TaskTest.php', label: 'TaskTest.php'}]}],
  },
  {id: '.env.example', label: '.env.example'},
  {id: 'artisan', label: 'artisan'},
  {id: 'composer.json', label: 'composer.json'},
  {id: 'package.json', label: 'package.json'},
  {id: 'vite.config.js', label: 'vite.config.js'},
]
</script>

<template>



  <div class="w-full h-full flex items-center gap-2">
    <Card class="w-sidebar-width shrink-0 gap-0 relative isolate h-full min-h-0 overflow-hidden p-0 noise-texture solid-surface bg-surface border border-border shadow-popover!">

      <!-- Selected Project -->
      <div class="h-header-height border-b border-border flex shrink-0 items-center px-2 text-sm">
        <Button type="button" size="sm" variant="outline" class="w-full">
          Selected Project
          <ChevronsUpDown aria-hidden="true" />
        </Button>
      </div>

      <!-- File Tree -->
      <div class="h-full min-h-0 w-sidebar-width shrink-0 overflow-y-auto">
        <Tree :data="fileTree" aria-label="Project files"/>
      </div>
    </Card>

    <Card class="grow gap-0 relative isolate h-full min-h-0 overflow-hidden p-0 noise-texture solid-surface bg-surface border border-border shadow-popover!">

      <!-- Tabs -->
      <div class="h-header-height border-b border-border flex shrink-0 items-center gap-2 px-2">
        <Button type="button" size="sm" variant="secondary">TaskController.php</Button>
        <Button type="button" size="sm" variant="ghost">Task.php</Button>
        <Button type="button" size="sm" variant="ghost">web.php</Button>
      </div>

      <!-- Editor -->
      <div class="h-full min-h-0 min-w-0 flex-1 overflow-hidden pl-2 py-4 noise-texture solid-surface bg-surface">
        <CodeEditor/>
      </div>
    </Card>
  </div>

</template>
