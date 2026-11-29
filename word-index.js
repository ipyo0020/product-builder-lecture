"use strict";

const wordIndex = (() => {
  const initials = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", "기타"];
  const chunks = new Map();
  const pending = new Map();

  window.registerMongmongiWords = (group, text) => {
    chunks.set(group, text.split("\n"));
    if (chunks.size > 4) chunks.delete(chunks.keys().next().value);
  };

  function groupFor(text) {
    const initial = initials.indexOf(text[0]);
    if (initial >= 0) return initial;
    const code = text.charCodeAt(0) - 0xac00;
    return code >= 0 && code < 11172 ? Math.floor(code / 588) : initials.length - 1;
  }

  function load(group) {
    if (chunks.has(group)) {
      const words = chunks.get(group);
      chunks.delete(group);
      chunks.set(group, words);
      return Promise.resolve(words);
    }
    if (pending.has(group)) return pending.get(group);
    const request = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./words/" + group + ".js";
      script.onload = () => {
        script.remove();
        if (chunks.has(group)) resolve(chunks.get(group));
        else reject(new Error("Missing word index"));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("Failed to load word index"));
      };
      document.head.append(script);
    }).finally(() => pending.delete(group));
    pending.set(group, request);
    return request;
  }

  function lowerBound(words, key) {
    let first = 0;
    let last = words.length;
    while (first < last) {
      const mid = Math.floor((first + last) / 2);
      if (words[mid].toLowerCase() < key) first = mid + 1;
      else last = mid;
    }
    return first;
  }

  async function find(query, initial, page, pageSize) {
    const group = initial === "animals" ? initial : query ? groupFor(query) : initial;
    const wordData = window.mongmongiWordData;
    if (!wordData) throw new Error("Missing word manifest");
    if (!(group === "animals" ? wordData.animals : wordData.groups[group])) {
      return { words: [], total: 0, page: 0 };
    }
    const words = await load(group);
    const onlyInitial = query.length === 1 && initials.includes(query);
    const initialCode = initials.indexOf(query);
    const prefix = onlyInitial ? "" : query;
    const animalInitial = group === "animals" && onlyInitial && initialCode < 19;
    const start = animalInitial ? lowerBound(words, String.fromCharCode(0xac00 + initialCode * 588))
      : prefix ? lowerBound(words, prefix) : 0;
    const end = animalInitial ? lowerBound(words, String.fromCharCode(0xac00 + (initialCode + 1) * 588))
      : prefix ? lowerBound(words, prefix + "\uffff") : words.length;
    const total = end - start;
    const currentPage = Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1));
    const offset = start + currentPage * pageSize;
    return { words: words.slice(offset, Math.min(end, offset + pageSize)), total, page: currentPage };
  }

  return { initials, find };
})();
