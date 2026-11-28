/** Parse one HTTP byte range. null means send the complete representation. */
export function parseByteRange(header, size) {
  if (!Number.isSafeInteger(size) || size < 0) throw new RangeError('Invalid resource size');
  if (typeof header !== 'string' || !/^bytes=/i.test(header.trim())) return null;
  const value = header.trim();
  // Multipart responses are intentionally unsupported; HTTP permits a full 200.
  if (value.includes(',')) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return { unsatisfiable: true };
  const length = BigInt(size);
  let start;
  let end;
  if (!match[1]) {
    const suffix = BigInt(match[2]);
    if (suffix === 0n) return { unsatisfiable: true };
    start = suffix >= length ? 0n : length - suffix;
    end = length - 1n;
  } else {
    start = BigInt(match[1]);
    end = match[2] ? BigInt(match[2]) : length - 1n;
    if (start >= length || end < start) return { unsatisfiable: true };
    if (end >= length) end = length - 1n;
  }
  // BigInt avoids overflow on arbitrarily large client-supplied endpoints.
  return { start: Number(start), end: Number(end) };
}
