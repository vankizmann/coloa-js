<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { withBase } from "vitepress";

// Two versions of one photo on top of each other, split by a line that follows
// the pointer: the source, the coloa-js result and reSmush.it's. Every file is
// shown as it is; zoom goes to 400 % with sharp pixels, where compression
// artefacts show.
const props = defineProps({
    name: { type: String, required: true },
    left: { type: String, default: 'resmush' },
    right: { type: String, default: 'coloa' },
    zoom: { type: Number, default: 0 },
});

const versions : any = {
    source: { label: 'Source', file: 'source.jpg' },
    resmush: { label: 'reSmush.it', file: 'resmush.jpg' },
    coloa: { label: 'coloa-js', file: 'coloa.webp' },
};

const zooms = [
    { label: 'Fit', value: 0 },
    { label: '100 %', value: 1 },
    { label: '200 %', value: 2 },
    { label: '400 %', value: 4 },
];

const [leftKey, rightKey, zoom, split, dragging] = [
    ref(props.left), ref(props.right), ref(props.zoom), ref(50), ref(false)
];

const [stage, view] = [
    ref<any>(null), ref<any>(null)
];

// Zoomed in, the photo is wider than the frame; it starts scrolled to the middle,
// where the line is.
onMounted(async () => {

    await nextTick();

    if ( view.value ) {
        view.value.scrollLeft = (view.value.scrollWidth - view.value.clientWidth) / 2;
    }
});

const file = (key : string) => {
    return withBase(`/compare/${props.name}/${versions[key].file}`);
};

// Zoom levels count in pixels of the result, whatever width it has; until the
// image has loaded, 1280 px is assumed.
const natural = ref(1280);

const width = computed(() => {
    return zoom.value === 0 ? '100%' : `${natural.value * zoom.value}px`;
});

// Measured from a result; the source is the larger original, scaled by the browser.
const measure = (event : any) => {

    if ( rightKey.value === 'source' ) {
        return;
    }

    natural.value = event.target.naturalWidth || natural.value;
};

const move = (event : any) => {

    if ( ! dragging.value && event.type !== 'pointerdown' ) {
        return;
    }

    let box = stage.value.getBoundingClientRect();

    split.value = Math.min(100, Math.max(0, (event.clientX - box.left) / box.width * 100));
};

const start = (event : any) => {

    dragging.value = true;
    event.target.setPointerCapture?.(event.pointerId);

    move(event);
};
</script>

<template>
    <div class="compare-slider">
        <div class="compare-slider__bar">
            <select v-model="leftKey" aria-label="Left side">
                <option v-for="(version, key) in versions" :key="key" :value="key">{{ version.label }}</option>
            </select>
            <span class="compare-slider__zoom">
                <button v-for="entry in zooms" :key="entry.value" :class="{ active: zoom === entry.value }" @click="zoom = entry.value">{{ entry.label }}</button>
            </span>
            <select v-model="rightKey" aria-label="Right side">
                <option v-for="(version, key) in versions" :key="key" :value="key">{{ version.label }}</option>
            </select>
        </div>
        <div ref="view" class="compare-slider__view">
            <div ref="stage" class="compare-slider__stage" :class="{ pixelated: zoom >= 2 }" :style="{ width }" @pointerdown="start" @pointermove="move" @pointerup="dragging = false" @pointercancel="dragging = false">
                <img :src="file(leftKey)" :alt="versions[leftKey].label" draggable="false">
                <img class="compare-slider__right" :src="file(rightKey)" @load="measure" :alt="versions[rightKey].label" draggable="false" :style="{ clipPath: `inset(0 0 0 ${split}%)` }">
                <div class="compare-slider__line" :style="{ left: `${split}%` }"></div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.compare-slider {
    margin: 16px 0 40px;
}

.compare-slider__bar {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    font-size: 14px;
    color: var(--vp-c-text-2);
}

.compare-slider__bar select {
    padding: 2px 6px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
    background: var(--vp-c-bg);
}

.compare-slider__zoom {
    display: inline-flex;
    gap: 4px;
}

.compare-slider__zoom button {
    padding: 2px 10px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
}

.compare-slider__zoom button.active {
    color: var(--vp-button-brand-text);
    background: var(--vp-button-brand-bg);
    border-color: transparent;
}

.compare-slider__view {
    max-height: 80vh;
    overflow: auto;
    border-radius: 8px;
    background: var(--vp-c-bg-soft);
}

.compare-slider__stage {
    position: relative;
    cursor: ew-resize;
    touch-action: pan-y;
    user-select: none;
}

.compare-slider__stage img {
    display: block;
    width: 100%;
}

.compare-slider__stage.pixelated img {
    image-rendering: pixelated;
}

.compare-slider__right {
    position: absolute;
    inset: 0;
}

.compare-slider__line {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background: #ffffff;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4);
    pointer-events: none;
}
</style>