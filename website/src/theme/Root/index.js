import React from 'react';
import OriginalRoot from '@theme-original/Root';
import { OrganizationSchema } from '../../refine-theme/organization-schema';
import { CookieBanner } from '../../new-site/cookie-banner';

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
