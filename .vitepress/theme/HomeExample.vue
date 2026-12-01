<script setup lang="ts">
import CompareSlider from "./CompareSlider.vue";
</script>

<template>
    <!-- One example under the hero buttons: source against coloa-js. -->
    <div class="home-example">
        <CompareSlider name="average-person" left="source" right="coloa" />
    </div>
</template>

<style scoped>
.home-example {
    max-width: 1000px;
    margin: 64px auto 0;
    text-align: left;
}

.home-example :deep(.compare-slider) {
    margin-bottom: 0;
}
</style>
