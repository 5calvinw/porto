import type { Metadata } from "next";
import { PlainText } from "@/components/PlainText";
import { projects } from "@/content";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  return { title: project?.name, description: project?.what };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  return <PlainText path={`/projects/${slug}`} />;
}
