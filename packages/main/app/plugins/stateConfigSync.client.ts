export default defineNuxtPlugin({
  name: "stateConfigSync",
  dependsOn: ["pinia"],

  hooks: {
    "app:created"() {
      const { restore, listenToChange } = useRestoreState();
      // On the map, the URL (`?state=…#map=…`) is the source of truth and is
      // handled by useUrlStateSync (see pages/map.vue)
      const isMapPage = /^\/[a-z]{2}\/map(\/|$)|^\/map(\/|$)/.test(
        window.location.pathname,
      );
      if (!isMapPage) {
        void restore();
      }

      // activate the watching of the state changes
      listenToChange();
    },
  },
});
