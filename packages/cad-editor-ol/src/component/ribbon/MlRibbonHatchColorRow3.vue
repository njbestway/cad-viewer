<template>
  <ml-ribbon-property-color-dropdown
    :model-value="modelValue"
    :disabled="disabled || fillType === 'solid'"
    :control-width="controlWidth"
    :allow-none="fillType === 'pattern'"
    @update:modelValue="handleColorChange"
  />
</template>

<script setup lang="ts">
import type { AcCmColor } from '@mlightcad/data-model'
import { computed } from 'vue'

import { hatchRibbonCommand } from '../../command'
import MlRibbonPropertyColorDropdown from './MlRibbonPropertyColorDropdown.vue'

interface Props {
  backgroundColorValue?: AcCmColor
  gradient2ColorValue?: AcCmColor
  disabled?: boolean
  controlWidth?: string
  fillType: 'solid' | 'pattern' | 'gradient'
}

const props = defineProps<Props>()

const modelValue = computed(() => {
  // Show backgroundColor for pattern, gradient2Color for gradient, undefined for solid
  switch (props.fillType) {
    case 'pattern':
      return props.backgroundColorValue
    case 'gradient':
      return props.gradient2ColorValue
    default: // solid
      return undefined
  }
})

const handleColorChange = (color: AcCmColor | undefined) => {
  // Call different methods based on fillType
  switch (props.fillType) {
    case 'pattern':
      // "None" clears the pattern background (transparent gaps), matching
      // the properties panel background colour field.
      hatchRibbonCommand.setBackgroundColor(color ? color.toString() : 'None')
      break
    case 'gradient':
      if (color !== undefined) {
        hatchRibbonCommand.setGradient2Color(color.toString())
      }
      break
    // For solid, we don't update anything in row 3
  }
}
</script>
