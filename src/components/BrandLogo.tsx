import skpLogo from "../skp-logo.png";

type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
};

export function BrandLogo({ className = "", imageClassName = "" }: BrandLogoProps) {
  return (
    <div
      className={`flex items-center justify-center overflow-hidden rounded-lg bg-slate-950/80 ring-1 ring-slate-700/70 ${className}`}
    >
      <img
        src={skpLogo}
        alt="SKP logo"
        className={`h-full w-full object-contain ${imageClassName}`}
      />
    </div>
  );
}
