import { ErrorState } from "@/components/Shared/ErrorState/ErrorState";

export default function NotFound() {
  return <ErrorState kind="notFound" />;
}
