import { z } from 'zod';

/**
 * Zod 4 reworded every built-in issue message. API clients (and the UI) receive
 * these strings verbatim through `validate()`, so this global error map keeps the
 * exact zod 3 wording. Messages set explicitly on a schema always take precedence.
 *
 * Imported for its side effect by every module that builds zod schemas.
 */

/** zod 3 type names used in "received X" messages. */
function receivedType(input: unknown, expected: string): string {
  if (input === undefined) return 'undefined';
  if (input === null) return 'null';
  if (typeof input === 'number') {
    if (Number.isNaN(input)) return 'nan';
    // zod 3 only distinguished integer/float when the integer check failed
    return expected === 'int' ? (Number.isInteger(input) ? 'integer' : 'float') : 'number';
  }
  if (Array.isArray(input)) return 'array';
  if (input instanceof Date) return 'date';
  return typeof input;
}

/**
 * Reproduces the zod 3 output for a non-finite or fractional number on an integer field: the integer check always
 * failed ("Expected integer, received float") and so did the range checks the value
 * violates, each with its own (custom or default) message, in declaration order.
 */
function infinityMessage(iss: { input?: unknown; inst?: unknown; schema?: unknown }): string {
  const input = iss.input as number;
  const checks = (((iss.schema ?? iss.inst) as { _zod?: { def?: { checks?: unknown[] } } } | undefined)?._zod?.def?.checks ?? []) as {
    _zod: { def: { check: string; format?: string; value?: number | bigint; inclusive?: boolean; error?: (i: unknown) => string | undefined } };
  }[];
  const out: string[] = [];
  let hasInt = false;
  for (const c of checks) {
    const d = c._zod.def;
    const custom = () => (typeof d.error === 'function' ? d.error(iss) : undefined);
    if (d.check === 'number_format' && (d.format === 'safeint' || d.format === 'int32' || d.format === 'uint32')) {
      hasInt = true;
      out.push('Expected integer, received float');
    } else if (d.check === 'greater_than' && (d.inclusive ? input < Number(d.value) : input <= Number(d.value))) {
      out.push(custom() ?? `Number must be greater than${d.inclusive ? ' or equal to' : ''} ${String(d.value)}`);
    } else if (d.check === 'less_than' && (d.inclusive ? input > Number(d.value) : input >= Number(d.value))) {
      out.push(custom() ?? `Number must be less than${d.inclusive ? ' or equal to' : ''} ${String(d.value)}`);
    }
  }
  // no integer check: zod 3 plain z.number() accepted Infinity; keep a type error rather than pass it
  return hasInt || out.length ? out.join(', ') : 'Expected number, received number';
}

z.config({
  customError: (iss) => {
    switch (iss.code) {
      case 'invalid_type': {
        if (iss.input === undefined) return 'Required';
        // zod 4 rejects +/-Infinity (z.number()) and fractions (.int()) without running the range
        // checks that follow; zod 3 ran them all, so rebuild its combined message.
        if (typeof iss.input === 'number' && !Number.isNaN(iss.input)) {
          const nonFinite = iss.expected === 'number' && !Number.isFinite(iss.input);
          const fraction = iss.expected === 'int' && Number.isFinite(iss.input) && !Number.isInteger(iss.input);
          if (nonFinite || fraction) return infinityMessage(iss);
        }
        const expected = iss.expected === 'int' ? 'integer' : iss.expected === 'record' ? 'object' : iss.expected;
        return `Expected ${expected}, received ${receivedType(iss.input, iss.expected)}`;
      }
      case 'invalid_value': {
        if (iss.input === undefined) return 'Required';
        if (typeof iss.input !== 'string') {
          // zod 3 reported a type error listing the options for non-string input
          const options = ((iss.values ?? []) as unknown[]).map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ');
          return `Expected ${options}, received ${receivedType(iss.input, '')}`;
        }
        const values = (iss.values ?? []) as unknown[];
        const list = values.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ');
        return `Invalid enum value. Expected ${list}, received '${String(iss.input)}'`;
      }
      case 'too_small': {
        const min = String(iss.minimum);
        if (iss.origin === 'string') return `String must contain ${iss.inclusive ? 'at least' : 'over'} ${min} character(s)`;
        if (iss.origin === 'array') return `Array must contain ${iss.inclusive ? 'at least' : 'more than'} ${min} element(s)`;
        if (iss.origin === 'number' || iss.origin === 'int') return `Number must be greater than${iss.inclusive ? ' or equal to' : ''} ${min}`;
        return undefined;
      }
      case 'too_big': {
        const max = String(iss.maximum);
        if (iss.origin === 'string') return `String must contain ${iss.inclusive ? 'at most' : 'under'} ${max} character(s)`;
        if (iss.origin === 'array') return `Array must contain ${iss.inclusive ? 'at most' : 'less than'} ${max} element(s)`;
        if (iss.origin === 'number' || iss.origin === 'int') return `Number must be less than${iss.inclusive ? ' or equal to' : ''} ${max}`;
        return undefined;
      }
      case 'invalid_format': {
        if (iss.format === 'email') return 'Invalid email';
        if (iss.format === 'url') return 'Invalid url';
        if (iss.format === 'regex') return 'Invalid';
        return undefined;
      }
      default:
        return undefined;
    }
  },
});

export {};
