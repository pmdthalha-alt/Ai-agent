class ArrayHelper {
  static unique(arr) {
    return [...new Set(arr)];
  }

  static flatten(arr) {
    return arr.reduce((flat, item) => flat.concat(Array.isArray(item) ? ArrayHelper.flatten(item) : item), []);
  }

  static chunk(arr, size) {
    return Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, (i + 1) * size));
  }

  static shuffle(arr) {
    const newArr = [...arr];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
  }

  static groupBy(arr, key) {
    return arr.reduce((grouped, item) => {
      const groupKey = item[key];
      if (!grouped[groupKey]) grouped[groupKey] = [];
      grouped[groupKey].push(item);
      return grouped;
    }, {});
  }

  static sortBy(arr, key) {
    return [...arr].sort((a, b) => (a[key] > b[key] ? 1 : -1));
  }

  static findBy(arr, key, value) {
    return arr.find((item) => item[key] === value);
  }

  static removeItem(arr, item) {
    return arr.filter((x) => x !== item);
  }

  static removeDuplicates(arr, key) {
    return [...new Map(arr.map((x) => [x[key], x])).values()];
  }
}

module.exports = ArrayHelper;
