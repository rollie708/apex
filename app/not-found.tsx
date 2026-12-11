import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-start py-32">
      <p className="text-[15px] text-graphite">Page not found</p>
      <h1 className="wide mt-3 max-w-2xl text-title font-semibold">This trail doesn&apos;t go anywhere.</h1>
      <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-graphite">
        The page may have moved, or the token address is wrong.
      </p>
      <div className="mt-10 flex gap-3">
        <Button href="/launches" size="lg">
          Browse launches
        </Button>
        <Button href="/" variant="secondary" size="lg">
          Go home
        </Button>
      </div>
    </div>
  );
}
