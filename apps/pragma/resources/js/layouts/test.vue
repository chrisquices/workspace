<script setup lang="ts">
import 'vue-sonner/style.css'
import {Toaster} from 'vue-sonner'
</script>

<template>
  <div class="json-container">

    <!-- Arrays and objects below are alternative structures. -->

    <!-- Render json-comma only when another sibling follows. -->

    <!-- For arrays -->
    <details open>
      <summary class="json-collapsible">
      <span class="json-toggle">
        <ChevronDown />
      </span>

        <span class="json-opening-bracket">
        [

          <!-- Visible only when collapsed -->
        <span class="json-collapsed-preview">
          …]
          <span class="json-comma">,</span>
        </span>
      </span>

        <span class="json-item-count">73 items</span>

        <span class="json-separator">

        <!-- Separator -->
        <Separator class="border border-border-faint" />
      </span>
      </summary>

      <!-- Indented by --json-indent; hidden automatically when collapsed -->
      <div class="json-children">

        <!-- Primitive array entries have no key or colon -->
        <span class="json-array-item">
        <span class="json-value" data-type="string">"value"</span>
        <span class="json-comma">,</span>
      </span>

        <!-- Nested objects/arrays render this structure recursively -->
        <div class="json-container">

          <!-- Recursive object or array output -->
        </div>

      </div>

      <!-- Aligned with the opening bracket; hidden when collapsed -->
      <div class="json-closing-bracket">
        ]
        <span class="json-comma">,</span>
      </div>
    </details>

    <!-- For objects -->
    <details open>
      <summary class="json-collapsible">
      <span class="json-toggle">
        <ChevronDown />
      </span>

        <span class="json-opening-bracket">
        {

          <!-- Visible only when collapsed -->
        <span class="json-collapsed-preview">
          …}
          <span class="json-comma">,</span>
        </span>
      </span>

        <span class="json-item-count">14 items</span>

        <span class="json-separator">

        <!-- Separator -->
        <Separator class="border border-border-faint" />
      </span>
      </summary>

      <!-- Indented by --json-indent; hidden automatically when collapsed -->
      <div class="json-children">

        <!-- For keys/values -->
        <span class="json-key-value">
        <span class="json-key">"key"</span>
        <span class="json-colon">:</span>
        <span class="json-spacer"> </span>

          <!-- Strings include quotes; numbers, booleans and null do not -->
        <span class="json-value" data-type="string">"value"</span>

        <span class="json-comma">,</span>
      </span>

        <!-- For keys containing nested objects/arrays -->
        <div class="json-key-value">
          <span class="json-key">"nested"</span>
          <span class="json-colon">:</span>
          <span class="json-spacer"> </span>

          <div class="json-value">
            <div class="json-container">

              <!-- Recursive output; its closing bracket owns the comma -->
            </div>
          </div>
        </div>

      </div>

      <!-- Aligned with the opening bracket; hidden when collapsed -->
      <div class="json-closing-bracket">
        }
        <span class="json-comma">,</span>
      </div>
    </details>

    <!-- Empty arrays/objects render inline as [] or {}, without a toggle. -->

  </div>
</template>
