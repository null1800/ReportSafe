import React from 'react';

/** Official ReportSafe logo supplied by the user. */
export default function ReportSafeLogo() {
  return (
    <picture className="block w-full">
      <source srcSet="/reportsafe-logo.svg" media="(prefers-color-scheme: dark)" />
      <img
        src="/reportsafe-logo-light.svg"
        alt="ReportSafe Law Enforcement Portal"
        className="mx-auto block h-auto w-full max-w-[250px] rounded-lg"
      />
    </picture>
  );
}
