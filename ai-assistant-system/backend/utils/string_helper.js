class StringHelper {
  static capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  static camelCase(str) {
    return str.replace(/(?:^\w|[A-Z]|\b\w)/g, (w, i) => (i === 0 ? w.toLowerCase() : w.toUpperCase())).replace(/\s+/g, "");
  }

  static snakeCase(str) {
    return str.replace(/\W+/g, "_").toLowerCase();
  }

  static slugify(str) {
    return str.toLowerCase().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
  }

  static truncate(str, length, suffix = "...") {
    return str.length > length ? str.slice(0, length - suffix.length) + suffix : str;
  }

  static repeat(str, times) {
    return new Array(times + 1).join(str);
  }

  static reverse(str) {
    return str.split("").reverse().join("");
  }

  static countWords(str) {
    return str.trim().split(/\s+/).length;
  }

  static removeWhitespace(str) {
    return str.replace(/\s/g, "");
  }

  static replaceAll(str, find, replace) {
    return str.split(find).join(replace);
  }
}

module.exports = StringHelper;
