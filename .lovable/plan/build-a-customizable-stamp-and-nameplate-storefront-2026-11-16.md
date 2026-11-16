# Build a customizable stamp and nameplate storefront

## Customer experience
- Replace the home placeholder with a premium, responsive storefront for stamps, seals, acrylic and stainless nameplates.
- Add search, category filters, product cards and product customization with a live, draggable 3D preview; make text, shape, finish, dimensions and colors update immediately.
- Preserve each configured item in a guest cart, collect delivery details, save an enquiry, and open WhatsApp with an encoded order summary and a copy fallback. Do not claim that WhatsApp opened means the seller received the order; no payment flow.
- Make WhatsApp availability and contact number configurable. The number remains unset until supplied; provide a useful saved-enquiry fallback meanwhile.

## Seller experience
- Enable email/password authentication, create owner profile and separate role records, and protect seller-only catalog, settings and enquiry management.
- Support configurable categories/products, prices, materials, contact details, and enquiry status updates. Seed a small illustrative catalog with clearly described estimate pricing that the seller can change.
- Use the supplied owner email as the initial owner identity; allow the seller to update their email later.

## Technical approach
- Use Lovable Cloud for persistence and auth; public catalog reads and guest enquiry creation are narrowly permitted, while seller changes and enquiry reads require the server-verified owner role.
- Create additive database schema with explicit table grants, RLS, owner-profile and role setup on signup, and public catalog seed rows.
- Use the existing TanStack Start / React 19 stack and React Three Fiber 9 / Drei 10 for a browser-only product preview; retain semantic design tokens and add route-specific SEO metadata.
- Verify the public shopping flow and seller sign-in/dashboard boundary, test the order formatting and total calculations, and check preview build/runtime logs.

## Assumptions and launch details
- Use “Imprint Works” as a temporary storefront name until the seller provides a final brand name.
- The initial catalog and INR prices are illustrative estimates, not confirmed business pricing; sellers can revise them in the dashboard.
- WhatsApp Business is not active yet, so live WhatsApp delivery cannot be verified until the seller activates it and adds the business number.
