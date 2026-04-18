class ObjectHelper {
  static clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  static merge(...objects) {
    return objects.reduce((merged, obj) => ({ ...merged, ...obj }), {});
  }

  static pickKeys(obj, keys) {
    return keys.reduce((picked, key) => {
      if (key in obj) picked[key] = obj[key];
      return picked;
    }, {});
  }

  static omitKeys(obj, keys) {
    return Object.keys(obj).reduce((result, key) => {
      if (!keys.includes(key)) result[key] = obj[key];
      return result;
    }, {});
  }

  static isEmpty(obj) {
    return Object.keys(obj).length === 0;
  }

  static invert(obj) {
    return Object.keys(obj).reduce((inverted, key) => {
      inverted[obj[key]] = key;
      return inverted;
    }, {});
  }

  static findKey(obj, value) {
    return Object.keys(obj).find((key) => obj[key] === value);
  }

  static deepMerge(target, source) {
    for (const key in source) {
      if (source[key] && typeof source[key] === "object") {
        target[key] = ObjectHelper.deepMerge(target[key] || {}, source[key]);
      } else {
        target[key] = source[key];
      }
    }
    return target;
  }

  static getNestedValue(obj, path) {
    return path.split(".").reduce((current, prop) => current?.[prop], obj);
  }
}

module.exports = ObjectHelper;
