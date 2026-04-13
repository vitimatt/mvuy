import { type SchemaTypeDefinition } from 'sanity';

import { paragraphType } from './paragraph';
import { postType } from './post';
import { siteSettingsType } from './siteSettings';

export const schemaTypes: SchemaTypeDefinition[] = [
  siteSettingsType,
  paragraphType,
  postType,
];
