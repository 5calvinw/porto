import type { Metadata } from "next";
import { PlainText } from "@/components/PlainText";
import { channels } from "@/content";

type Props = { params: Promise<{ channel: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return channels.map((c) => ({ channel: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { channel } = await params;
  return { title: channels.find((c) => c.slug === channel)?.title };
}

export default async function Channel({ params }: Props) {
  const { channel } = await params;
  return <PlainText path={`/${channel}`} />;
}
