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

z.config({
  customError: (iss) => {
    switch (iss.code) {
      case 'invalid_type': {
        if (iss.input === undefined) return 'Required';
        const expected = iss.expected === 'int' ? 'integer' : iss.expected === 'record' ? 'object' : iss.expected;
        return `Expected ${expected}, received ${receivedType(iss.input, iss.expected)}`;
      }
      case 'invalid_value': {
        if (iss.input === undefined) return 'Required';
        const values = (iss.values ?? []) as unknown[];
        const list = values.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ');
        return `Invalid enum value. Expected ${list}, received '${String(iss.input)}'`;
      }
      case 'too_small': {
        const min = String(iss.minimum);
        if (iss.origin === 'string') return `String must contain ${iss.inclusive ? 'at least' : 'over'} ${min} character(s)`;
        if (iss.origin === 'array') return `Array must contain ${iss.inclusive ? 'at least' : 'more than'} ${min} element(s)`;
        if (iss.origin === 'number') return `Number must be greater than${iss.inclusive ? ' or equal to' : ''} ${min}`;
        return undefined;
      }
      case 'too_big': {
        const max = String(iss.maximum);
        if (iss.origin === 'string') return `String must contain ${iss.inclusive ? 'at most' : 'under'} ${max} character(s)`;
        if (iss.origin === 'array') return `Array must contain ${iss.inclusive ? 'at most' : 'less than'} ${max} element(s)`;
        if (iss.origin === 'number') return `Number must be less than${iss.inclusive ? ' or equal to' : ''} ${max}`;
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
