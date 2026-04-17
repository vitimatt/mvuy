export type BlockImage = {
  asset: { url: string } | null;
  alt?: string | null;
  caption?: string | null;
  linkUrl?: string | null;
} | null;

export type Block = {
  _id: string;
  title: string | null;
  text: string | null;
  image: BlockImage;
};
