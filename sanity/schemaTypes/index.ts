import { type SchemaTypeDefinition } from 'sanity';

import { contentBlockType } from './block';
import { postType } from './post';
import { siteSettingsType } from './siteSettings';

export const schemaTypes: SchemaTypeDefinition[] = [
  siteSettingsType,
  contentBlockType,
  postType,
];
