import Image from "next/image";

// Real LancerMents brand mark (apple-touch icon) shared by the navbar, sidebar,
// auth pages, and footer.
export default function LancerMentsLogoMark({
  className = "h-6 w-6 rounded-md object-contain",
  alt = "LancerMents",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <Image
      src="/apple-touch-icon.png"
      alt={alt}
      width={96}
      height={96}
      sizes="96px"
      className={className}
    />
  );
}
