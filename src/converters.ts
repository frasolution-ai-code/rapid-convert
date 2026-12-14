export type ConverterId =
  | 'int-hex'
  | 'hex-int'
  | 'int-bin'
  | 'bin-int'
  | 'int-oct'
  | 'oct-int'
  | 'hex-bin'
  | 'bin-hex'
  | 'str-hex'
  | 'hex-str'
  | 'str-bin'
  | 'bin-str'
  | 'str-dec'
  | 'dec-str'
  | 'base-any'

export interface ConverterDef {
  id: ConverterId
  label: string
  shortLabel: string
  description: string
  inputPlaceholder: string
  outputLabel: string
  /** Whether the input is treated as a free-form string that can stay across related modes */
  preservesInput: boolean
  convert: (input: string) => { ok: true; value: string } | { ok: false; error: string }
}

function cleanNumber(s: string): string {
  return s.trim().replace(/[\s_]/g, '').replace(/^0x/i, '').replace(/^0b/i, '').replace(/^0o/i, '')
}

function parseIntSafe(s: string, base: number): bigint | null {
  const cleaned = cleanNumber(s)
  if (!cleaned) return null
  try {
    // Support negative
    const neg = cleaned.startsWith('-')
    const body = neg ? cleaned.slice(1) : cleaned
    if (!body) return null
    // grok left this in commenting out in case we need it later
    // const n = BigInt(parseInt(body, base) || '0') // fallback but better use BigInt directly where possible
    // Better parsing for bigint from string in base
    let val = 0n
    const digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    for (const c of body.toLowerCase()) {
      const d = digits.indexOf(c)
      if (d < 0 || d >= base) return null
      val = val * BigInt(base) + BigInt(d)
    }
    return neg ? -val : val
  } catch {
    return null
  }
}

function toBase(n: bigint, base: number): string {
  if (n === 0n) return '0'
  const neg = n < 0n
  let v = neg ? -n : n
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  let out = ''
  while (v > 0n) {
    out = digits[Number(v % BigInt(base))] + out
    v = v / BigInt(base)
  }
  return neg ? '-' + out : out
}

function textToBytes(s: string): number[] {
  const encoder = new TextEncoder()
  return Array.from(encoder.encode(s))
}

function bytesToText(bytes: number[]): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes))
  } catch {
    // fallback latin1-ish
    return String.fromCharCode(...bytes.map((b) => b & 0xff))
  }
}

function parseHexBytes(s: string): number[] | null {
  const cleaned = s.replace(/[\s,_-]/g, '').replace(/^0x/i, '')
  if (!cleaned) return []
  if (cleaned.length % 2 !== 0) return null
  const bytes: number[] = []
  for (let i = 0; i < cleaned.length; i += 2) {
    const pair = cleaned.slice(i, i + 2)
    if (!/^[0-9a-fA-F]{2}$/.test(pair)) return null
    bytes.push(parseInt(pair, 16))
  }
  return bytes
}

function parseBinBytes(s: string): number[] | null {
  const cleaned = s.replace(/[\s,_]/g, '').replace(/^0b/i, '')
  if (!cleaned) return []
  if (cleaned.length % 8 !== 0) return null
  const bytes: number[] = []
  for (let i = 0; i < cleaned.length; i += 8) {
    const group = cleaned.slice(i, i + 8)
    if (!/^[01]{8}$/.test(group)) return null
    bytes.push(parseInt(group, 2))
  }
  return bytes
}

function parseDecBytes(s: string): number[] | null {
  const parts = s.trim().split(/[\s,]+/).filter(Boolean)
  if (!parts.length) return []
  const bytes: number[] = []
  for (const p of parts) {
    const n = parseInt(p, 10)
    if (isNaN(n) || n < 0 || n > 255) return null
    bytes.push(n)
  }
  return bytes
}

export const converters: ConverterDef[] = [
  {
    id: 'int-hex',
    label: 'Integer → Hex',
    shortLabel: 'Int → Hex',
    description: 'Convert a decimal integer to hexadecimal',
    inputPlaceholder: 'e.g. 42 or -255',
    outputLabel: 'Hex',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 10)
      if (n === null) return { ok: false, error: 'Invalid integer' }
      return { ok: true, value: toBase(n, 16) }
    },
  },
  {
    id: 'hex-int',
    label: 'Hex → Integer',
    shortLabel: 'Hex → Int',
    description: 'Convert a hexadecimal number to decimal integer',
    inputPlaceholder: 'e.g. 2A or 0xFF',
    outputLabel: 'Decimal',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 16)
      if (n === null) return { ok: false, error: 'Invalid hex' }
      return { ok: true, value: n.toString(10) }
    },
  },
  {
    id: 'int-bin',
    label: 'Integer → Binary',
    shortLabel: 'Int → Bin',
    description: 'Convert a decimal integer to binary',
    inputPlaceholder: 'e.g. 42',
    outputLabel: 'Binary',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 10)
      if (n === null) return { ok: false, error: 'Invalid integer' }
      return { ok: true, value: toBase(n, 2) }
    },
  },
  {
    id: 'bin-int',
    label: 'Binary → Integer',
    shortLabel: 'Bin → Int',
    description: 'Convert a binary number to decimal integer',
    inputPlaceholder: 'e.g. 101010 or 0b1010',
    outputLabel: 'Decimal',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 2)
      if (n === null) return { ok: false, error: 'Invalid binary' }
      return { ok: true, value: n.toString(10) }
    },
  },
  {
    id: 'int-oct',
    label: 'Integer → Octal',
    shortLabel: 'Int → Oct',
    description: 'Convert a decimal integer to octal',
    inputPlaceholder: 'e.g. 42',
    outputLabel: 'Octal',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 10)
      if (n === null) return { ok: false, error: 'Invalid integer' }
      return { ok: true, value: toBase(n, 8) }
    },
  },
  {
    id: 'oct-int',
    label: 'Octal → Integer',
    shortLabel: 'Oct → Int',
    description: 'Convert an octal number to decimal integer',
    inputPlaceholder: 'e.g. 52 or 0o52',
    outputLabel: 'Decimal',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 8)
      if (n === null) return { ok: false, error: 'Invalid octal' }
      return { ok: true, value: n.toString(10) }
    },
  },
  {
    id: 'hex-bin',
    label: 'Hex → Binary',
    shortLabel: 'Hex → Bin',
    description: 'Convert hexadecimal to binary',
    inputPlaceholder: 'e.g. 2A',
    outputLabel: 'Binary',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 16)
      if (n === null) return { ok: false, error: 'Invalid hex' }
      return { ok: true, value: toBase(n, 2) }
    },
  },
  {
    id: 'bin-hex',
    label: 'Binary → Hex',
    shortLabel: 'Bin → Hex',
    description: 'Convert binary to hexadecimal',
    inputPlaceholder: 'e.g. 101010',
    outputLabel: 'Hex',
    preservesInput: true,
    convert: (input) => {
      const n = parseIntSafe(input, 2)
      if (n === null) return { ok: false, error: 'Invalid binary' }
      return { ok: true, value: toBase(n, 16) }
    },
  },
  {
    id: 'str-hex',
    label: 'String → Hex',
    shortLabel: 'Str → Hex',
    description: 'Convert text (UTF-8) to hexadecimal bytes',
    inputPlaceholder: 'e.g. Hello or 42',
    outputLabel: 'Hex bytes',
    preservesInput: true,
    convert: (input) => {
      const bytes = textToBytes(input)
      return {
        ok: true,
        value: bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' '),
      }
    },
  },
  {
    id: 'hex-str',
    label: 'Hex → String',
    shortLabel: 'Hex → Str',
    description: 'Convert hexadecimal bytes to text (UTF-8)',
    inputPlaceholder: 'e.g. 48 65 6C 6C 6F',
    outputLabel: 'Text',
    preservesInput: true,
    convert: (input) => {
      const bytes = parseHexBytes(input)
      if (bytes === null) return { ok: false, error: 'Invalid hex bytes (need even length)' }
      return { ok: true, value: bytesToText(bytes) }
    },
  },
  {
    id: 'str-bin',
    label: 'String → Binary',
    shortLabel: 'Str → Bin',
    description: 'Convert text (UTF-8) to binary bytes',
    inputPlaceholder: 'e.g. Hi',
    outputLabel: 'Binary bytes',
    preservesInput: true,
    convert: (input) => {
      const bytes = textToBytes(input)
      return {
        ok: true,
        value: bytes.map((b) => b.toString(2).padStart(8, '0')).join(' '),
      }
    },
  },
  {
    id: 'bin-str',
    label: 'Binary → String',
    shortLabel: 'Bin → Str',
    description: 'Convert binary bytes to text (UTF-8)',
    inputPlaceholder: 'e.g. 01001000 01101001',
    outputLabel: 'Text',
    preservesInput: true,
    convert: (input) => {
      const bytes = parseBinBytes(input)
      if (bytes === null) return { ok: false, error: 'Invalid binary bytes (groups of 8 bits)' }
      return { ok: true, value: bytesToText(bytes) }
    },
  },
  {
    id: 'str-dec',
    label: 'String → Decimal bytes',
    shortLabel: 'Str → Dec',
    description: 'Convert text (UTF-8) to decimal byte values',
    inputPlaceholder: 'e.g. AB',
    outputLabel: 'Decimal bytes',
    preservesInput: true,
    convert: (input) => {
      const bytes = textToBytes(input)
      return { ok: true, value: bytes.join(' ') }
    },
  },
  {
    id: 'dec-str',
    label: 'Decimal bytes → String',
    shortLabel: 'Dec → Str',
    description: 'Convert decimal byte values (0–255) to text',
    inputPlaceholder: 'e.g. 65 66',
    outputLabel: 'Text',
    preservesInput: true,
    convert: (input) => {
      const bytes = parseDecBytes(input)
      if (bytes === null) return { ok: false, error: 'Invalid decimal bytes (0–255)' }
      return { ok: true, value: bytesToText(bytes) }
    },
  },
]

export function getConverter(id: ConverterId): ConverterDef {
  const c = converters.find((x) => x.id === id)
  if (!c) throw new Error(`Unknown converter: ${id}`)
  return c
}

/** Groups that share compatible input semantics so the value can be kept */
export const inputCompatibleGroups: ConverterId[][] = [
  // Numeric integer-ish inputs
  ['int-hex', 'int-bin', 'int-oct'],
  // Hex-looking
  ['hex-int', 'hex-bin', 'hex-str'],
  // Binary-looking
  ['bin-int', 'bin-hex', 'bin-str'],
  // Free text / string inputs
  ['str-hex', 'str-bin', 'str-dec'],
]
