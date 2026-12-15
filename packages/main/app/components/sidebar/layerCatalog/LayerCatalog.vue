<script lang="ts" setup>
import LayerCatalogBreadcrumb from "./LayerCatalogBreadcrumb.vue";
import LayerCatalogTable from "./LayerCatalogTable.vue";
import LayerCatalogTree from "./LayerCatalogTree.vue";
import LayerCatalogTreeMobile from "./LayerCatalogTreeMobile.vue";
import useConceptPath, { collectConceptIds } from "./useConceptPath";

const conceptId = ref<string | null>(null);

const { concepts, status } = useThesaurus();
const path = useConceptPath(concepts, status, conceptId);
const parentLabel = computed(() => path.value.at(-2)?.label);
const currentLabel = computed(() => path.value.at(-1)?.label);

// The selected concept and all concepts below it, none for all layers. Kept
// while the concepts are reloaded, so the table isn't reloaded unfiltered.
const filterConceptIds = computed<string[]>((previous) => {
  if (status.value !== "success") {
    return previous ?? [];
  }
  const current = path.value.at(-1);
  return current?.id
    ? [current.id, ...collectConceptIds(current.children)]
    : [];
});

const isDesktop = useIsDesktop();

// On mobile there is only room for either the tree or the table. On desktop
// both are shown and this is ignored.
const mobileView = ref<"table" | "tree">("table");
const isTableVisible = computed(
  () => isDesktop.value || mobileView.value === "table",
);

const panelScroller = usePanelScroller();
const tableColumn = useTemplateRef<HTMLElement>("tableColumn");
provide(
  panelScrollerKey,
  computed(() => (isDesktop.value ? tableColumn.value : panelScroller.value)),
);
</script>

<template>
  <div class="flex min-h-full flex-col md:h-full md:flex-row">
    <div
      v-if="isDesktop"
      class="relative w-75 shrink-0 [scrollbar-gutter:stable] overflow-y-auto border-r border-default p-4"
    >
      <LayerCatalogTree v-model:concept-id="conceptId" :concepts :status />
    </div>
    <LayerCatalogTreeMobile
      v-else-if="mobileView === 'tree'"
      v-model:concept-id="conceptId"
      :concepts
      :status
      @close="mobileView = 'table'"
    />
    <div
      v-show="isTableVisible"
      ref="tableColumn"
      data-testid="catalog-scroller"
      class="group/catalog relative flex min-w-0 flex-1 [scrollbar-gutter:stable] flex-col gap-4 px-4 py-3 md:gap-8 md:overflow-y-auto md:p-8"
    >
      <!-- While the user types on a phone, the search field moves up, so the
           first results show above the keyboard. The block comes back a bit
           later, so a tap on a result does not move before it lands. -->
      <div
        class="grid grid-rows-[1fr] transition-[grid-template-rows] delay-150 duration-0 max-md:group-has-[input:focus]/catalog:grid-rows-[0fr] max-md:group-has-[input:focus]/catalog:delay-0"
      >
        <div class="flex min-h-0 flex-col gap-4 overflow-hidden">
          <div
            v-if="!isDesktop && currentLabel"
            class="border-y border-default py-2"
          >
            <UButton
              color="accent"
              variant="ghost"
              block
              trailing-icon="i-lucide-chevron-right"
              data-testid="catalog-tree-open"
              @click="mobileView = 'tree'"
            >
              {{ currentLabel }}
            </UButton>
          </div>
          <LayerCatalogBreadcrumb :parentLabel :currentLabel :status />
        </div>
      </div>
      <LayerCatalogTable :conceptIds="filterConceptIds" />
    </div>
  </div>
</template>
