import type { Metadata } from "next";
import { PlainText } from "@/components/PlainText";
import { achievements } from "@/content";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return achievements.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: achievements.find((a) => a.slug === slug)?.title };
}

export default async function AchievementPage({ params }: Props) {
  const { slug } = await params;
  return <PlainText path={`/achievements/${slug}`} />;
}
