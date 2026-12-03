interface ReportSafeLogoProps {
  alt?: string;
  className?: string;
}

export default function ReportSafeLogo({
  alt = 'ReportSafe',
  className = 'mx-auto block h-auto w-full max-w-[250px]',
}: ReportSafeLogoProps) {
  return (
    <span className="block w-full">
      <img
        src="/reportsafe-logo-light.svg"
        alt={alt}
        className={`${className} dark:hidden`}
      />
      <img
        src="/reportsafe-logo.svg"
        alt={alt}
        className={`${className} hidden dark:block`}
      />
    </span>
  );
}
