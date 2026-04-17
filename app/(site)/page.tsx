import { HomePageClient } from '@/components/HomePageClient';
import { client } from '@/sanity/lib/client';
import type { Block } from '@/types/content';

const BLOCKS_QUERY = `*[_type == "contentBlock"] | order(orderRank) {
  _id,
  title,
  text,
  image {
    asset->{
      url
    },
    alt,
    caption,
    linkUrl
  }
}`;

export const revalidate = 60;

export default async function HomePage() {
  const blocks = await client.fetch<Block[]>(BLOCKS_QUERY);

  return (
    <main className="home">
      <HomePageClient blocks={blocks} />
    </main>
  );
}
