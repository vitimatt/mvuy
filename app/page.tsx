import { HexParagraphs } from '@/components/HexParagraphs';
import { client } from '@/sanity/lib/client';
import type { Paragraph } from '@/types/content';

const PARAGRAPHS_QUERY = `*[_type == "paragraph"] | order(_createdAt asc) {
  _id,
  title,
  text
}`;

export const revalidate = 60;

export default async function HomePage() {
  const paragraphs = await client.fetch<Paragraph[]>(PARAGRAPHS_QUERY);

  return (
    <main>
      <HexParagraphs paragraphs={paragraphs} />
    </main>
  );
}
