CREATE TYPE public.app_role AS ENUM ('owner');
CREATE TABLE public.profiles (id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, email TEXT NOT NULL DEFAULT '', display_name TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TABLE public.user_roles (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(user_id, role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role) RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
REVOKE ALL ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;
CREATE TABLE public.product_categories (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', active BOOLEAN NOT NULL DEFAULT true, sort_order INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
GRANT SELECT ON public.product_categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_categories TO authenticated;
GRANT ALL ON public.product_categories TO service_role;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Browse active categories" ON public.product_categories FOR SELECT TO anon USING (active);
CREATE POLICY "Signed-in category browsing" ON public.product_categories FOR SELECT TO authenticated USING (active OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Owner manages categories" ON public.product_categories FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'owner'));
CREATE TABLE public.products (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), category_id UUID NOT NULL REFERENCES public.product_categories(id) ON DELETE RESTRICT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, short_description TEXT NOT NULL DEFAULT '', base_price NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (base_price >= 0), price_options JSONB NOT NULL DEFAULT '{"sizes":[]}'::jsonb, customization_options JSONB NOT NULL DEFAULT '{}'::jsonb, active BOOLEAN NOT NULL DEFAULT true, sort_order INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Browse active products" ON public.products FOR SELECT TO anon USING (active);
CREATE POLICY "Signed-in product browsing" ON public.products FOR SELECT TO authenticated USING (active OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Owner manages products" ON public.products FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'owner'));
CREATE TABLE public.store_settings (setting_key TEXT PRIMARY KEY, setting_value JSONB NOT NULL DEFAULT 'null'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
GRANT SELECT ON public.store_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read store settings" ON public.store_settings FOR SELECT TO anon USING (true);
CREATE POLICY "Signed-in users can read store settings" ON public.store_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Owner manages store settings" ON public.store_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'owner'));
CREATE TABLE public.customer_enquiries (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), reference TEXT NOT NULL UNIQUE, customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL, customer_email TEXT NOT NULL DEFAULT '', delivery_address TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, postal_code TEXT NOT NULL, special_instructions TEXT NOT NULL DEFAULT '', items JSONB NOT NULL DEFAULT '[]'::jsonb, total_quantity INTEGER NOT NULL DEFAULT 0, estimated_total NUMERIC(12,2) NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'whatsapp_order_initiated' CHECK (status IN ('whatsapp_order_initiated','enquiry_received','quotation_sent','customer_approved','in_production','dispatched','delivered','cancelled')), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
GRANT SELECT, UPDATE, DELETE ON public.customer_enquiries TO authenticated;
GRANT ALL ON public.customer_enquiries TO service_role;
ALTER TABLE public.customer_enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads enquiries" ON public.customer_enquiries FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Owner updates enquiries" ON public.customer_enquiries FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Owner deletes enquiries" ON public.customer_enquiries FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'owner'));
CREATE OR REPLACE FUNCTION public.normalize_enquiry_items() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE input_item JSONB; clean_items JSONB := '[]'::jsonb; custom JSONB; size_options JSONB; option_row JSONB; product_id_value UUID; product_name_value TEXT; category_name_value TEXT; product_price NUMERIC(10,2); resolved_price NUMERIC(10,2); line_quantity INTEGER; total_units INTEGER := 0; total_amount NUMERIC(12,2) := 0; matched_size BOOLEAN;
BEGIN
 IF jsonb_typeof(NEW.items) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.items) < 1 OR jsonb_array_length(NEW.items) > 20 THEN RAISE EXCEPTION 'Select between 1 and 20 products.'; END IF;
 FOR input_item IN SELECT value FROM jsonb_array_elements(NEW.items) AS rows(value) LOOP
  BEGIN product_id_value := (input_item->>'product_id')::UUID; line_quantity := (input_item->>'quantity')::INTEGER; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Invalid product or quantity.'; END;
  IF line_quantity < 1 OR line_quantity > 99 THEN RAISE EXCEPTION 'Quantity must be between 1 and 99.'; END IF;
  SELECT p.name,c.name,p.base_price,p.price_options->'sizes' INTO product_name_value,category_name_value,product_price,size_options FROM public.products p JOIN public.product_categories c ON c.id=p.category_id WHERE p.id=product_id_value AND p.active AND c.active;
  IF NOT FOUND THEN RAISE EXCEPTION 'A selected product is no longer available.'; END IF;
  custom := COALESCE(input_item->'customization','{}'::jsonb); resolved_price := product_price;
  IF COALESCE(jsonb_typeof(size_options),'null')='array' AND jsonb_array_length(size_options)>0 THEN
   matched_size := false;
   FOR option_row IN SELECT value FROM jsonb_array_elements(size_options) AS sizes(value) LOOP
    IF option_row->>'label'=custom->>'size' THEN resolved_price := (option_row->>'price')::NUMERIC; matched_size := true; EXIT; END IF;
   END LOOP;
   IF NOT matched_size THEN RAISE EXCEPTION 'Select an available size for each product.'; END IF;
  END IF;
  clean_items := clean_items || jsonb_build_array(jsonb_build_object('product_id',product_id_value,'product_name',product_name_value,'category',category_name_value,'unit_price',resolved_price,'quantity',line_quantity,'subtotal',resolved_price*line_quantity,'customization',custom));
  total_units := total_units+line_quantity; total_amount := total_amount+(resolved_price*line_quantity);
 END LOOP;
 NEW.items:=clean_items; NEW.total_quantity:=total_units; NEW.estimated_total:=total_amount; RETURN NEW;
END; $$;
CREATE TRIGGER customer_enquiries_normalize_items BEFORE INSERT ON public.customer_enquiries FOR EACH ROW EXECUTE FUNCTION public.normalize_enquiry_items();
CREATE OR REPLACE FUNCTION public.create_guest_enquiry(p_customer_name TEXT,p_customer_phone TEXT,p_customer_email TEXT,p_delivery_address TEXT,p_city TEXT,p_state TEXT,p_postal_code TEXT,p_special_instructions TEXT,p_items JSONB) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE order_reference TEXT; phone_digits TEXT;
BEGIN
 IF length(trim(COALESCE(p_customer_name,'')))<2 OR length(p_customer_name)>120 THEN RAISE EXCEPTION 'Enter your full name.'; END IF;
 phone_digits:=regexp_replace(COALESCE(p_customer_phone,''),'[^0-9]','','g'); IF length(phone_digits)<10 OR length(phone_digits)>15 THEN RAISE EXCEPTION 'Enter a valid mobile number.'; END IF;
 IF length(trim(COALESCE(p_delivery_address,'')))<5 OR length(trim(COALESCE(p_city,'')))<2 OR length(trim(COALESCE(p_state,'')))<2 OR length(trim(COALESCE(p_postal_code,'')))<4 THEN RAISE EXCEPTION 'Complete your delivery address.'; END IF;
 IF length(COALESCE(p_customer_email,''))>254 OR length(COALESCE(p_special_instructions,''))>1200 THEN RAISE EXCEPTION 'One of the details is too long.'; END IF;
 order_reference:='IW-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 INSERT INTO public.customer_enquiries(reference,customer_name,customer_phone,customer_email,delivery_address,city,state,postal_code,special_instructions,items) VALUES(order_reference,trim(p_customer_name),trim(p_customer_phone),trim(COALESCE(p_customer_email,'')),trim(p_delivery_address),trim(p_city),trim(p_state),trim(p_postal_code),trim(COALESCE(p_special_instructions,'')),p_items);
 RETURN order_reference;
END; $$;
REVOKE ALL ON FUNCTION public.create_guest_enquiry(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_enquiry(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,JSONB) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.handle_storefront_auth_user() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 INSERT INTO public.profiles(id,email,display_name) VALUES(NEW.id,COALESCE(NEW.email,''),COALESCE(NEW.raw_user_meta_data->>'display_name','')) ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email,updated_at=now();
 IF lower(COALESCE(NEW.email,''))='chiragkapoor.du.or.23@gmail.com' THEN INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'owner') ON CONFLICT(user_id,role) DO NOTHING; END IF; RETURN NEW; END; $$;
CREATE TRIGGER storefront_auth_user_created AFTER INSERT OR UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_storefront_auth_user();
INSERT INTO public.product_categories(slug,name,description,sort_order) VALUES ('rubber-stamps','Rubber Stamps','Clear impressions for everyday office work.',1),('self-inking-stamps','Self-Inking Stamps','A crisp, convenient impression with every press.',2),('pre-inked-stamps','Pre-Inked Stamps','Fine detail with a smooth, quiet touch.',3),('company-seals','Company Seals','Distinctive seals for official documents.',4),('embossing-seals','Embossing Seals','Raised marks for formal papers.',5),('acrylic-nameplates','Acrylic Nameplates','Contemporary signs for desks, doors and walls.',6),('stainless-steel-nameplates','Stainless Steel Nameplates','Durable brushed metal with an elegant finish.',7),('office-nameplates','Office Nameplates','Personalized room and reception signage.',8),('custom-nameplates','Custom Nameplates','Made-to-order plates for your unique project.',9);
INSERT INTO public.products(category_id,slug,name,short_description,base_price,price_options,customization_options,sort_order) SELECT c.id,v.slug,v.name,v.description,v.base_price,v.price_options::jsonb,v.customization_options::jsonb,1 FROM (VALUES
('rubber-stamps','everyday-rubber-stamp','Everyday Rubber Stamp','A dependable custom stamp for forms, packaging and daily use.',249,'{"sizes":[{"label":"Small · 2 × 1 in","price":249},{"label":"Medium · 3 × 2 in","price":349},{"label":"Large · 4 × 2 in","price":449}]}','{"shapes":["Rectangular","Round"],"inkColors":["Blue","Black","Red","Green"],"bodyColors":["Walnut","Black","Red"]}'),
('self-inking-stamps','self-inking-office-stamp','Self-Inking Office Stamp','A self-inking favorite built for busy desks and repeat use.',499,'{"sizes":[{"label":"Small · 2 × 1 in","price":499},{"label":"Medium · 3 × 2 in","price":649},{"label":"Large · 4 × 2 in","price":799}]}','{"shapes":["Rectangular","Round"],"inkColors":["Blue","Black","Red","Green"],"bodyColors":["Black","Red","Blue"]}'),
('pre-inked-stamps','fine-detail-pre-inked-stamp','Fine Detail Pre-Inked Stamp','A smooth impression with room for fine text and detail.',399,'{"sizes":[{"label":"Small · 2 × 1 in","price":399},{"label":"Medium · 3 × 2 in","price":549},{"label":"Large · 4 × 2 in","price":699}]}','{"shapes":["Rectangular","Round"],"inkColors":["Blue","Black","Red","Green"],"bodyColors":["Black","Blue","Burgundy"]}'),
('company-seals','custom-company-seal','Custom Company Seal','A formal seal personalized with your business details.',599,'{"sizes":[{"label":"Standard · 1.5 in","price":599},{"label":"Large · 2 in","price":799}]}','{"shapes":["Round","Rectangular"],"finishes":["Brushed","Polished","Matte"]}'),
('embossing-seals','handheld-embossing-seal','Handheld Embossing Seal','A tactile raised seal for certificates and formal papers.',1499,'{"sizes":[{"label":"Standard · 1.5 in","price":1499},{"label":"Large · 2 in","price":1899}]}','{"shapes":["Round","Rectangular"],"finishes":["Brushed","Polished","Matte"]}'),
('acrylic-nameplates','personalized-acrylic-nameplate','Personalized Acrylic Nameplate','A crisp modern desk or door plate made to your layout.',899,'{"sizes":[{"label":"12 × 6 in","price":899},{"label":"18 × 6 in","price":1199},{"label":"24 × 8 in","price":1599}]}','{"materials":["Black acrylic","White acrylic","Frosted acrylic","Clear acrylic"],"textColors":["Silver","Gold","Black","White","Blue"],"mounting":["Desk stand","Wall studs","Adhesive"]}'),
('stainless-steel-nameplates','brushed-steel-nameplate','Brushed Steel Nameplate','An enduring stainless plate with an elegant brushed finish.',1199,'{"sizes":[{"label":"12 × 4 in","price":1199},{"label":"18 × 6 in","price":1699},{"label":"24 × 8 in","price":2299}]}','{"materials":["Brushed stainless","Matte stainless","Polished stainless"],"textColors":["Black","Silver","Gold"],"mounting":["Wall studs","Adhesive"]}'),
('office-nameplates','reception-office-sign','Reception & Office Sign','A refined personalized sign for rooms, reception and desks.',1299,'{"sizes":[{"label":"12 × 6 in","price":1299},{"label":"18 × 6 in","price":1699},{"label":"24 × 8 in","price":2199}]}','{"materials":["Acrylic","Brushed stainless","Matte black"],"textColors":["Black","Silver","Gold","White"],"mounting":["Desk stand","Wall studs","Adhesive"]}'),
('custom-nameplates','made-to-measure-metal-plate','Made-to-Measure Metal Plate','A flexible custom plate for equipment, doors and one-off projects.',799,'{"sizes":[{"label":"6 × 2 in","price":799},{"label":"12 × 4 in","price":1199},{"label":"18 × 6 in","price":1699}]}','{"materials":["Brushed stainless","Matte aluminum","Black anodized"],"textColors":["Black","Silver","Gold","White"],"mounting":["Screw holes","Adhesive","No mounting"]}')
) AS v(category_slug,slug,name,description,base_price,price_options,customization_options) JOIN public.product_categories c ON c.slug=v.category_slug;
INSERT INTO public.store_settings(setting_key,setting_value) VALUES ('business_name','"Imprint Works"'::jsonb),('whatsapp_business_number','""'::jsonb),('support_number','""'::jsonb),('whatsapp_visible','true'::jsonb),('default_order_message','"Please confirm my customized order and share the final quotation and delivery details."'::jsonb),('hero_note','"Thoughtfully made, one impression at a time."'::jsonb);
