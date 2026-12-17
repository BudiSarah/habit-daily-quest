-- Hanya untuk pemilik database testing. Isi nama DB, username dan UID kedua akun uji.
-- Jangan memasukkan password. Akun dengan progres atau inventori yang bentrok ditolak.
DO $prepare$
DECLARE
  target_db text := 'GANTI_NAMA_DB_TEST';
  name_a text := 'GANTI_USERNAME_A';
  name_b text := 'GANTI_USERNAME_B';
  uid_a integer := 0;
  uid_b integer := 0;
BEGIN
  IF target_db='GANTI_NAMA_DB_TEST' OR current_database()<>target_db
     OR uid_a<=0 OR uid_b<=0 OR uid_a=uid_b THEN
    RAISE EXCEPTION 'Periksa nama database testing dan kedua UID.';
  END IF;
  PERFORM 1 FROM public.users
    WHERE role='player' AND ((id=uid_a AND username=name_a) OR (id=uid_b AND username=name_b))
    ORDER BY id FOR UPDATE;
  IF (SELECT count(*) FROM public.users WHERE role='player' AND
      ((id=uid_a AND username=name_a) OR (id=uid_b AND username=name_b)))<>2 THEN
    RAISE EXCEPTION 'Pasangan UID dan username akun uji tidak cocok.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE id IN(uid_a,uid_b)
      AND (level<>1 OR exp<>0 OR gems<>1000 OR shards<>0 OR standard_pity<>0 OR equipped_border IS NOT NULL))
     OR EXISTS (SELECT 1 FROM public.inventory WHERE user_id IN(uid_a,uid_b))
     OR EXISTS (SELECT 1 FROM public.habits WHERE user_id IN(uid_a,uid_b) AND is_completed)
     OR EXISTS (SELECT 1 FROM public.daily_activity WHERE user_id IN(uid_a,uid_b) AND completed_count>0)
     OR EXISTS (SELECT 1 FROM public.gacha_history WHERE user_id IN(uid_a,uid_b)) THEN
    RAISE EXCEPTION 'Gunakan dua akun testing baru tanpa progres. Tidak ada data yang diubah.';
  END IF;
  UPDATE public.users SET exp=60, gems=70, shards=150, standard_pity=19 WHERE id=uid_a;
  UPDATE public.users SET gems=30, shards=50 WHERE id=uid_b;
END
$prepare$;
