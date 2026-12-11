import { blockInfo, FieldSpec, SlotSpec } from './blocks';

const DOCS_BASE = 'https://developer.sailpoint.com/docs/extensibility/transforms/operations/';

/** Page name of each transform type in the SailPoint developer documentation. */
const DOC_PAGES: Record<string, string> = {
  accountAttribute: 'account-attribute',
  base64Decode: 'base64-decode',
  base64Encode: 'base64-encode',
  concat: 'concatenation',
  conditional: 'conditional',
  dateCompare: 'date-compare',
  dateFormat: 'date-format',
  dateMath: 'date-math',
  decomposeDiacriticalMarks: 'decompose-diacritical-marks',
  displayName: 'display-name',
  e164phone: 'e164-phone',
  firstValid: 'first-valid',
  generateRandomString: 'generate-random-string',
  getEndOfString: 'get-end-of-string',
  getReferenceIdentityAttribute: 'get-reference-identity-attribute',
  identityAttribute: 'identity-attribute',
  indexOf: 'index-of',
  iso3166: 'iso-3166',
  join: 'join',
  lastIndexOf: 'last-index-of',
  leftPad: 'left-pad',
  lookup: 'lookup',
  lower: 'lower',
  normalizeNames: 'name-normalizer',
  randomAlphaNumeric: 'random-alphanumeric',
  randomNumeric: 'random-numeric',
  reference: 'reference',
  replace: 'replace',
  replaceAll: 'replace-all',
  rfc5646: 'rfc-5646',
  rightPad: 'right-pad',
  rule: 'rule',
  split: 'split',
  static: 'static',
  substring: 'substring',
  trim: 'trim',
  upper: 'upper',
  usernameGenerator: 'username-generator',
  uuid: 'uuid-generator',
};

export interface HelpArgument {
  name: string;
  required: boolean;
  text: string;
}

export interface BlockHelp {
  label: string;
  description: string;
  url: string | null;
  arguments: HelpArgument[];
  variables: boolean;
}

export function docUrl(type: string): string | null {
  const page = DOC_PAGES[type];
  return page ? DOCS_BASE + page : null;
}

function fieldText(field: FieldSpec): string {
  const options = field.options ? ` One of ${field.options.join(', ')}.` : '';
  return (field.help ?? field.label) + options;
}

function slotText(slot: SlotSpec): string {
  if (slot.help) {
    return slot.help;
  }
  if (slot.multiple) {
    return 'A list of values or blocks.';
  }
  if (slot.implicit) {
    return 'A value or a block. Left empty, it reads the implicit input.';
  }
  return slot.literal ? 'A value or a block.' : 'A block.';
}

/** What the (i) pop-up says about a transform type: its purpose, its arguments and its documentation page. */
export function blockHelp(type: string): BlockHelp | null {
  const info = blockInfo(type);
  if (!info) {
    return null;
  }
  return {
    label: info.operation.label,
    description: info.operation.description,
    url: docUrl(type),
    arguments: [
      ...info.slots.map((slot) => ({ name: slot.key, required: slot.required === true, text: slotText(slot) })),
      ...info.fields.map((field) => ({ name: field.key, required: field.required === true, text: fieldText(field) })),
    ],
    variables: info.variables === true,
  };
}
