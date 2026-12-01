import { h } from "vue";
import DefaultTheme from "vitepress/theme";
import CompareSlider from "./CompareSlider.vue";
import HomeStats from "./HomeStats.vue";
import HomeExample from "./HomeExample.vue";
import "../theme.css";

export default {
    extends: DefaultTheme,
    Layout() {

        // Under the hero buttons the home page shows one example slider, then the
        // performance cards.
        return h(DefaultTheme.Layout, null, {
            'home-hero-actions-after': () => [h(HomeExample), h(HomeStats)],
        });
    },
    enhanceApp({ app } : any) {
        app.component('CompareSlider', CompareSlider);
    },
};