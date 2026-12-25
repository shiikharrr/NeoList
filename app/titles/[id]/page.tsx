import { TitleDetails } from "@/features/metadata/details";
import { notFound } from "next/navigation";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let contentId: string;
  try { contentId = decodeURIComponent(id); } catch { notFound(); }
  return <TitleDetails key={contentId} id={contentId} />;
}
