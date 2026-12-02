<script setup lang="ts">
import { withBase } from "vitepress";

// The facts under the hero buttons, one card each: the measured numbers that
// matter most, with a link to the page that explains them.
const stats = [
    { value: '15%', label: 'smaller files than reSmush.it' },
    { value: '0.988', label: 'SSIM, the same quality as reSmush.it' },
    { value: '1.5x', label: 'faster resizing than the Python version' },
    { value: '19x', label: 'faster crops than PHP Imagick at 64 MP' },
];
</script>

<template>
    <div class="home-stats">
        <div class="home-stats__grid">
            <div v-for="stat in stats" :key="stat.value" class="home-stats__card">
                <strong>{{ stat.value }}</strong>
                <span>{{ stat.label }}</span>
            </div>
        </div>
        <a class="home-stats__more" :href="withBase('/guide/performance')">See how it is measured →</a>
    </div>
</template>

<style scoped>
.home-stats {
    max-width: 1000px;
    margin: 64px auto 0;
    text-align: center;
}

.home-stats__grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
}

/* The cards look like the VitePress feature cards on the nano-ui home page:
 * the soft background with a matching border, 12 px corners, 24 px padding,
 * and the title over 14 px text, aligned left. The title is 21 px instead of
 * 16 px, so the numbers stand out. */
.home-stats__card {
    padding: 24px;
    border: 1px solid var(--vp-c-bg-soft);
    border-radius: 12px;
    background-color: var(--vp-c-bg-soft);
    text-align: left;
    transition: border-color 0.25s, background-color 0.25s;
}

.home-stats__card strong {
    display: block;
    font-size: 21px;
    font-weight: 600;
    line-height: 28px;
    color: var(--vp-c-text-1);
}

.home-stats__card span {
    display: block;
    padding-top: 8px;
    font-size: 14px;
    font-weight: 500;
    line-height: 24px;
    color: var(--vp-c-text-2);
}

.home-stats__more {
    display: inline-block;
    margin-top: 32px;
    font-size: 14px;
    font-weight: 600;
    color: var(--vp-c-brand-1);
    text-decoration: none;
}

.home-stats__more:hover {
    text-decoration: underline;
}

@media (max-width: 767px) {
    .home-stats__grid {
        grid-template-columns: repeat(2, 1fr);
    }
}
</style>
