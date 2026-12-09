<template>
  <div class="setting-block">
    <h3 class="setting-label">{{ label }}</h3>
    <div class="pill-segment" role="radiogroup" :aria-label="label">
      <button
        v-for="option in options"
        :key="String(option.value)"
        type="button"
        class="pill-option"
        role="radio"
        :class="{ 'is-active': modelValue === option.value }"
        :aria-checked="modelValue === option.value"
        :title="option.description"
        @click="emit('update:modelValue', option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
export interface PillChoice {
  value: string | number | boolean
  label: string
  description?: string
}

defineProps<{
  label: string
  modelValue: string | number | boolean
  options: readonly PillChoice[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | boolean): void
}>()
</script>

<style scoped>
.setting-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.setting-label {
  margin: 0;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--landing-text-dim, #93a3bd);
}

.pill-segment {
  display: flex;
  flex-wrap: wrap;
  border: 1px solid var(--landing-border-strong, rgba(122, 168, 240, 0.28));
  border-radius: 8px;
  background: rgba(7, 12, 22, 0.55);
  overflow: hidden;
}

.pill-option {
  flex: 1 1 0;
  min-width: 4.5rem;
  padding: 7px 8px;
  border: none;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
  color: var(--landing-text-dim, #93a3bd);
  cursor: pointer;
  text-align: center;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.pill-option:not(:last-child) {
  border-inline-end: 1px solid var(--landing-border, rgba(120, 160, 220, 0.14));
}

.pill-option:hover:not(.is-active) {
  background: rgba(59, 130, 246, 0.1);
  color: var(--landing-text, #e9eefb);
}

.pill-option.is-active {
  background: rgba(59, 130, 246, 0.22);
  color: #9cc4ff;
}
</style>
