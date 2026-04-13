import { defineField, defineType } from 'sanity';

export const siteSettingsType = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  fields: [
    defineField({
      name: 'email',
      title: 'Email',
      type: 'string',
      description: 'Site contact email shown on the page',
      validation: (rule) =>
        rule.custom((value) => {
          if (!value || typeof value !== 'string') return true;
          const v = value.trim();
          if (!v) return true;
          const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
          return ok || 'Enter a valid email address';
        }),
    }),
    defineField({
      name: 'instagram',
      title: 'Instagram',
      type: 'string',
      description: 'Full profile URL (e.g. https://instagram.com/yourname) or @username',
    }),
  ],
});
