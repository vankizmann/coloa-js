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
    gap: 24px;
}

.home-stats__card {
    padding: 36px 24px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.6);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.06);
    -webkit-backdrop-filter: blur(16px);
    backdrop-filter: blur(16px);
    transition: transform 0.25s ease;
}

.dark .home-stats__card {
    background: rgba(255, 255, 255, 0.08);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.25);
}

.home-stats__card:hover {
    transform: translateY(-2px);
}

.home-stats__card strong {
    display: block;
    font-size: 32px;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.02em;
    color: var(--vp-c-text-1);
}

.home-stats__card span {
    display: block;
    margin-top: 8px;
    font-size: 14px;
    line-height: 1.4;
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
