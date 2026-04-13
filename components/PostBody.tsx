import { PortableText, type PortableTextComponents } from '@portabletext/react';
import type { PortableTextBlock } from '@portabletext/types';

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => (
      <p className="post-body-block">{children}</p>
    ),
  },
};

type PostBodyProps = {
  value: PortableTextBlock[] | null | undefined;
};

export function PostBody({ value }: PostBodyProps) {
  if (!value?.length) {
    return <p className="post-body-block muted">No body content.</p>;
  }

  return <div className="post-body"><PortableText value={value} components={components} /></div>;
}
