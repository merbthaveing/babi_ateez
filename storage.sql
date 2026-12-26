insert into storage.buckets (id, name, public) values ('images','images',true), ('receipts','receipts',false)
on conflict (id) do nothing;
