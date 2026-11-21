# Finish the storefront

## Customer experience
- Keep the public catalog, customization, cart, and enquiry flow; test a real preview order through its saved confirmation.
- Add a responsive owner entry point with email/password sign-in and a role-checked management area.

## Seller tools
- Let the owner create and edit categories and products, including descriptions, prices, options, and visibility.
- Let the owner view saved enquiries and update their order status.
- Let the owner update storefront contact and messaging settings; leave WhatsApp unset until the business number is supplied.

## Verification
- Test owner access and customer checkout where the available account/session permits.
- Run relevant project tests and review the latest preview build and runtime signals.
- Keep existing sample products and estimate prices unchanged; note they still need business confirmation.

## Technical details
- Use existing Lovable Cloud authentication, separate owner roles, generated browser client, and owner-scoped database policies; do not add schema unless existing capabilities prove insufficient.
- Add the owner page and any shared UI in TanStack Start route/component patterns; use existing design tokens and components.
