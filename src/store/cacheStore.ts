import { defineStore } from "pinia";


interface option {
  label: string
  value: string
}


const cacheStore = defineStore("cache", {
    state: () => ({
        CacheUrlOptions: new Array<option>(),
        LastUrl: "",
        IsShowBox: false,
    }),
    persist: true,
});
export default cacheStore;

