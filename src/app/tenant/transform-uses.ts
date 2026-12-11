import { ListedTransform } from './isc-client';

/** Something in the tenant that reuses a transform by name, and stops working without it. */
export interface TransformUse {
  kind: 'transform' | 'identityProfile';
  name: string;
  /** Identity attribute the transform is mapped to, for an identity profile. */
  attribute?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a reference step to the transform `name` appears anywhere in `value`. */
export function referencesName(value: unknown, name: string): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => referencesName(item, name));
  }
  if (!isRecord(value)) {
    return false;
  }
  const attributes = value['attributes'];
  if (value['type'] === 'reference' && isRecord(attributes) && attributes['id'] === name) {
    return true;
  }
  return Object.values(value).some((item) => referencesName(item, name));
}

/** The other tenant transforms that reference `name`. */
export function transformUses(name: string, transforms: readonly ListedTransform[]): TransformUse[] {
  return transforms
    .filter((item) => item.name !== name && referencesName(item.document, name))
    .map((item) => ({ kind: 'transform', name: item.name }));
}

/** The identity attribute mappings that reference `name`, one per profile and attribute. */
export function profileUses(name: string, profiles: readonly unknown[]): TransformUse[] {
  const uses: TransformUse[] = [];
  for (const profile of profiles) {
    if (!isRecord(profile)) {
      continue;
    }
    const config = profile['identityAttributeConfig'];
    const mappings = isRecord(config) && Array.isArray(config['attributeTransforms']) ? config['attributeTransforms'] : [];
    for (const mapping of mappings) {
      if (isRecord(mapping) && referencesName(mapping['transformDefinition'], name)) {
        uses.push({
          kind: 'identityProfile',
          name: String(profile['name'] ?? profile['id'] ?? '?'),
          attribute: String(mapping['identityAttributeName'] ?? '?'),
        });
      }
    }
  }
  return uses;
}
