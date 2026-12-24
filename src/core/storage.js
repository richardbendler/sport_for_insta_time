

export const makeStorageFallback = () => {
  const memory = new Map();
  return {
    getItem: async (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: async (key, value) => {
      memory.set(key, value);
      return value;
    },
    removeItem: async (key) => {
      memory.delete(key);
      return null;
    },
    multiRemove: async (keys = []) => {
      keys.forEach((key) => memory.delete(key));
      return null;
    },
  };
};

export let AsyncStorage = makeStorageFallback();
try {
  const imported = require("@react-native-async-storage/async-storage");
  AsyncStorage = imported.default || imported;
} catch (error) {
  console.warn(
    "Native AsyncStorage module unavailable, falling back to in-memory storage.",
    error
  );
}
