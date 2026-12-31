export function serializeData(value: unknown): string {
  validateJsonValue(value, "$", new WeakSet());
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new TypeError('Cannot serialize undefined at "$".');
  }
  return serialized;
}

function validateJsonValue(value: unknown, path: string, ancestors: WeakSet<object>): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError(`Cannot serialize a non-finite number at "${path}".`);
    }
    return;
  }

  if (value === undefined) {
    throw new TypeError(`Cannot serialize undefined at "${path}".`);
  }

  if (typeof value !== "object") {
    throw new TypeError(`Cannot serialize ${typeof value} at "${path}".`);
  }

  if (value instanceof Date) throw new TypeError(`Cannot serialize Date at "${path}".`);
  if (value instanceof Set) throw new TypeError(`Cannot serialize Set at "${path}".`);
  if (value instanceof Map) throw new TypeError(`Cannot serialize Map at "${path}".`);

  if (ancestors.has(value)) {
    throw new TypeError(`Cannot serialize a circular value at "${path}".`);
  }
  ancestors.add(value);

  try {
    if (Array.isArray(value)) {
      validateArray(value, path, ancestors);
      return;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError(`Cannot serialize a non-plain object at "${path}".`);
    }

    for (const key of Reflect.ownKeys(value)) {
      if (typeof key === "symbol") {
        throw new TypeError(`Cannot serialize a symbol property at "${path}".`);
      }

      const propertyPath = appendPath(path, key);
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw new TypeError(
          `Cannot serialize a non-enumerable or accessor property at "${propertyPath}".`,
        );
      }
      validateJsonValue(descriptor.value, propertyPath, ancestors);
    }
  } finally {
    ancestors.delete(value);
  }
}

function validateArray(value: unknown[], path: string, ancestors: WeakSet<object>): void {
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === "symbol") {
      throw new TypeError(`Cannot serialize a symbol property at "${path}".`);
    }
    if (key === "length") continue;

    const index = Number(key);
    if (!Number.isInteger(index) || index < 0 || index >= value.length || String(index) !== key) {
      throw new TypeError(
        `Cannot serialize a non-index array property at "${appendPath(path, key)}".`,
      );
    }

    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError(
        `Cannot serialize a sparse or accessor array value at "${appendPath(path, key)}".`,
      );
    }
    validateJsonValue(descriptor.value, `${path}[${key}]`, ancestors);
  }

  for (let index = 0; index < value.length; index += 1) {
    if (!Object.hasOwn(value, index)) {
      throw new TypeError(`Cannot serialize a sparse array value at "${path}[${index}]".`);
    }
  }
}

function appendPath(path: string, key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}
