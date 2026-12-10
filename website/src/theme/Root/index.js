import React from 'react';
import OriginalRoot from '@theme-original/Root';
import { OrganizationSchema } from '../../refine-theme/organization-schema';
import { CookieBanner } from '../../new-site/cookie-banner';
// self-hosted fonts (bundled with hashed names), instead of render-blocking Google Fonts @imports
import '@fontsource-variable/inter';
import '@fontsource-variable/source-code-pro';
import '@fontsource/jetbrains-mono/400.css';

// Google Analytics consent: banner here, tags in plugins/consent.js
export default function Root(props) {
  return (
    <>
      <OrganizationSchema />
      <OriginalRoot {...props} />
      <CookieBanner />
    </>
  );
}
